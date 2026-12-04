import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
export { collection, onSnapshot, doc } from 'firebase/firestore';
import { 
  initializeFirestore, 
  doc, 
  getDoc,
  getDocFromServer, 
  collection,
  setDoc, 
  deleteDoc, 
  query,
  getDocs,
  writeBatch,
  enableMultiTabIndexedDbPersistence
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { Member, DepositTransaction, LoanTransaction, IncomeTransaction, ExpenseTransaction, BankTransaction, UserVisitLog, PeriodLabelsConfig } from './types';
import { 
  initialMembers, 
  initialDeposits, 
  initialLoans, 
  initialIncomes, 
  initialExpenses, 
  initialBankTransactions 
} from './mockData';

// Initialize Firebase App
const app = initializeApp(firebaseConfig);

// Initialize Auth
export const auth = getAuth(app);

// Check if running inside an iframe
const isInIframe = typeof window !== 'undefined' && window.self !== window.top;

// Initialize Firestore (CRITICAL: must refer to firestoreDatabaseId. Use long-polling inside an iframe, but use standard high-performance websockets on standalone/mobile for instant live updates)
export const db = initializeFirestore(app, {
  experimentalForceLongPolling: isInIframe,
  ignoreUndefinedProperties: true,
}, firebaseConfig.firestoreDatabaseId);

// Enable Firestore multi-tab IndexedDB offline persistence to secure offline inputs and prevent data loss on mobile/standalone PWAs
if (typeof window !== 'undefined') {
  enableMultiTabIndexedDbPersistence(db).catch((err) => {
    console.warn('Firestore offline persistence could not be enabled:', err.message);
  });
}

// Helper to recursively or flatly remove undefined fields before writing to Firestore
function cleanUndefined<T>(obj: T): T {
  if (obj === null || obj === undefined) return obj;
  if (Array.isArray(obj)) {
    return obj.map(item => cleanUndefined(item)) as any;
  }
  if (typeof obj === 'object') {
    const cleaned: any = {};
    for (const key of Object.keys(obj)) {
      const val = (obj as any)[key];
      if (val !== undefined) {
        cleaned[key] = cleanUndefined(val);
      }
    }
    return cleaned;
  }
  return obj;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): void {
  const errorMessage = error instanceof Error ? error.message : String(error);
  const errorCode = (error as any)?.code;

  // Gracefully handle connectivity, offline status, or temporary unavailability without throwing.
  const isConnectionOffline = 
    errorCode === 'unavailable' || 
    errorMessage.toLowerCase().includes('could not reach cloud firestore backend') ||
    errorMessage.toLowerCase().includes('client is offline') ||
    errorMessage.toLowerCase().includes('connection failed') ||
    errorMessage.toLowerCase().includes('unreachable');

  if (isConnectionOffline) {
    console.warn(`[Firestore Offline Mode] Operation ${operationType} on ${path || 'unknown'} is running locally/offline. Connection state: ${errorMessage}`);
    return; // Operating offline gracefully.
  }

  const errInfo: FirestoreErrorInfo = {
    error: errorMessage,
    authInfo: {
      userId: auth.currentUser?.uid || null,
      email: auth.currentUser?.email || null,
      emailVerified: auth.currentUser?.emailVerified || null,
      isAnonymous: auth.currentUser?.isAnonymous || null,
      tenantId: auth.currentUser?.tenantId || null,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email || null,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Skip anonymous login since it is restricted by the Firebase console configuration
export const signInPromise = Promise.resolve();

// CRITICAL CONSTRAINT: Test Firestore connection
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    console.log('Great! Firestore connection successfully established and online.');
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('the client is offline')) {
        console.warn("Firestore client is operating in local/offline mode. This is safe and fully supported — local changes will sync automatically when connectivity is restored.");
      } else {
        console.warn("Firestore client has started in offline or unreachable state: " + error.message);
      }
    }
  }
}
testConnection();

// CRUD operations with mandatory JSON error logging wrappers

// Seeding/Syncing Helper (batch check and insertion if database is empty)
export async function seedInitialDataIfDbEmpty(
  initMembers: Member[] = initialMembers, 
  initDeposits: DepositTransaction[] = initialDeposits,
  initLoans: LoanTransaction[] = initialLoans,
  initIncomes: IncomeTransaction[] = initialIncomes,
  initExpenses: ExpenseTransaction[] = initialExpenses,
  initBankTransactions: BankTransaction[] = initialBankTransactions
) {
  try {
    const statusRef = doc(db, 'system_config', 'status');
    const statusSnap = await getDoc(statusRef);
    
    // If status exists and has seeded: true, we NEVER auto-seed. This lets users clear everything.
    if (statusSnap.exists() && statusSnap.data()?.seeded === true) {
      console.log('Database has already been managed/seeded. Skipping auto-seed.');
      return;
    }

    const q = query(collection(db, 'members'));
    const snap = await getDocs(q);
    
    // If the members collection is empty, we ALWAYS seed the initial members and deposits to restore the database
    if (snap.empty) {
      console.log('Firestore is empty. Seeding standard list of members and initial deposits, loans, transactions in background...');
      const batch = writeBatch(db);
      
      initMembers.forEach((m) => {
        const docRef = doc(db, 'members', m.id);
        batch.set(docRef, cleanUndefined(m));
      });

      initDeposits.forEach((d) => {
        const docRef = doc(db, 'deposits', d.id);
        batch.set(docRef, cleanUndefined(d));
      });

      initLoans.forEach((l) => {
        const docRef = doc(db, 'loans', l.id);
        batch.set(docRef, cleanUndefined(l));
      });

      initIncomes.forEach((i) => {
        const docRef = doc(db, 'incomes', i.id);
        batch.set(docRef, cleanUndefined(i));
      });

      initExpenses.forEach((e) => {
        const docRef = doc(db, 'expenses', e.id);
        batch.set(docRef, cleanUndefined(e));
      });

      initBankTransactions.forEach((b) => {
        const docRef = doc(db, 'bankTransactions', b.id);
        batch.set(docRef, cleanUndefined(b));
      });

      await batch.commit();
      
      await setDoc(statusRef, { seeded: true });
      console.log('Initial data seeded successfully.');
    } else {
      // Even if members is not empty, mark seeded: true so we do not attempt to auto-seed later
      await setDoc(statusRef, { seeded: true });
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('offline')) {
      console.warn('Database auto-seed check deferred: running in local offline/cached mode. Seed sequence will complete upon next cloud connection.', error.message);
    } else {
      console.error('Failed to seed database:', error);
    }
  }
}

// Master Reset Helper for clearing all collections and re-seeding them
export async function clearAllDatabaseAndReset(
  initMembers: Member[] = initialMembers, 
  initDeposits: DepositTransaction[] = initialDeposits,
  initLoans: LoanTransaction[] = initialLoans,
  initIncomes: IncomeTransaction[] = initialIncomes,
  initExpenses: ExpenseTransaction[] = initialExpenses,
  initBankTransactions: BankTransaction[] = initialBankTransactions
) {
  const collections = ['members', 'deposits', 'loans', 'incomes', 'expenses', 'bankTransactions'];
  for (const colName of collections) {
    try {
      const q = query(collection(db, colName));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const batch = writeBatch(db);
        snap.forEach((doc) => {
          batch.delete(doc.ref);
        });
        await batch.commit();
      }
    } catch (e) {
      console.error(`Failed to clear collection ${colName}:`, e);
    }
  }

  // Seed back the pure initial state
  try {
    const batch = writeBatch(db);
    initMembers.forEach((m) => {
      batch.set(doc(db, 'members', m.id), cleanUndefined(m));
    });
    initDeposits.forEach((d) => {
      batch.set(doc(db, 'deposits', d.id), cleanUndefined(d));
    });
    initLoans.forEach((l) => {
      batch.set(doc(db, 'loans', l.id), cleanUndefined(l));
    });
    initIncomes.forEach((i) => {
      batch.set(doc(db, 'incomes', i.id), cleanUndefined(i));
    });
    initExpenses.forEach((e) => {
      batch.set(doc(db, 'expenses', e.id), cleanUndefined(e));
    });
    initBankTransactions.forEach((b) => {
      batch.set(doc(db, 'bankTransactions', b.id), cleanUndefined(b));
    });
    await batch.commit();
    await setDoc(doc(db, 'system_config', 'status'), { seeded: true });
    console.log('Database reset to factory initial state successfully.');
  } catch (error) {
    console.error('Failed to seed initial data during master reset:', error);
  }
}

// Wipe entire database completely (zero data)
export async function wipeAllDatabaseCompletely() {
  const collections = ['members', 'deposits', 'loans', 'incomes', 'expenses', 'bankTransactions'];
  for (const colName of collections) {
    try {
      const q = query(collection(db, colName));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const batch = writeBatch(db);
        snap.forEach((doc) => {
          batch.delete(doc.ref);
        });
        await batch.commit();
      }
    } catch (e) {
      console.error(`Failed to clear collection ${colName}:`, e);
    }
  }

  // Set the system config to mark it as managed (empty on purpose)
  try {
    await setDoc(doc(db, 'system_config', 'status'), { seeded: true });
    console.log('Successfully marked database status as wiped & managed.');
  } catch (err) {
    console.error('Failed to write empty system_config status:', err);
  }
}

// Restore entire backup data to cloud Firestore securely checking batch limits
export async function restoreAllDataToFirestore(data: {
  members?: Member[];
  deposits?: DepositTransaction[];
  loans?: LoanTransaction[];
  incomes?: IncomeTransaction[];
  expenses?: ExpenseTransaction[];
  bankTransactions?: BankTransaction[];
}) {
  // First, perform a full wipe so no unmatched/straggler documents remain from before
  await wipeAllDatabaseCompletely();

  // Helper chunk writer for batch limits in Firestore (max 500 documents per batch)
  const writeChunks = async (colName: string, items: any[]) => {
    if (!items || items.length === 0) return;
    const chunkSize = 300;
    for (let i = 0; i < items.length; i += chunkSize) {
      const chunk = items.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      chunk.forEach((item) => {
        batch.set(doc(db, colName, item.id), cleanUndefined(item));
      });
      await batch.commit();
    }
  };

  await writeChunks('members', data.members || []);
  await writeChunks('deposits', data.deposits || []);
  await writeChunks('loans', data.loans || []);
  // Let's verify collections in wipeAllDatabaseCompletely and save/load functions below:
  // In wipeAllDatabaseCompletely: ['members', 'deposits', 'loans', 'incomes', 'expenses', 'bankTransactions']
  // Let's check the schema for saveIncomeToFirestore: is it 'incomes'?
  // Yes: `const path = 'incomes/${i.id}'; await setDoc(doc(db, 'incomes', i.id), i);`
  // And expenses: `const path = 'expenses/${e.id}'; await setDoc(doc(db, 'expenses', e.id), e);`
  // And bankTransactions: `const path = 'bankTransactions/${b.id}'; await setDoc(doc(db, 'bankTransactions', b.id), b);`
  // So yes, it matched exactly!
  await writeChunks('incomes', data.incomes || []);
  await writeChunks('expenses', data.expenses || []);
  await writeChunks('bankTransactions', data.bankTransactions || []);
}

// 1. Members
export async function createOrUpdateMemberInFirestore(m: Member) {
  const path = `members/${m.id}`;
  try {
    await setDoc(doc(db, 'members', m.id), cleanUndefined(m));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteMemberFromFirestore(id: string) {
  const path = `members/${id}`;
  try {
    await deleteDoc(doc(db, 'members', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// 2. Deposits
export async function saveDepositToFirestore(d: DepositTransaction) {
  const path = `deposits/${d.id}`;
  try {
    await setDoc(doc(db, 'deposits', d.id), cleanUndefined(d));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteDepositFromFirestore(id: string) {
  const path = `deposits/${id}`;
  try {
    await deleteDoc(doc(db, 'deposits', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// 3. Loans
export async function saveLoanToFirestore(l: LoanTransaction) {
  const path = `loans/${l.id}`;
  try {
    await setDoc(doc(db, 'loans', l.id), cleanUndefined(l));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteLoanFromFirestore(id: string) {
  const path = `loans/${id}`;
  try {
    await deleteDoc(doc(db, 'loans', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// 4. Incomes
export async function saveIncomeToFirestore(i: IncomeTransaction) {
  const path = `incomes/${i.id}`;
  try {
    await setDoc(doc(db, 'incomes', i.id), cleanUndefined(i));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteIncomeFromFirestore(id: string) {
  const path = `incomes/${id}`;
  try {
    await deleteDoc(doc(db, 'incomes', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// 5. Expenses
export async function saveExpenseToFirestore(e: ExpenseTransaction) {
  const path = `expenses/${e.id}`;
  try {
    await setDoc(doc(db, 'expenses', e.id), cleanUndefined(e));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteExpenseFromFirestore(id: string) {
  const path = `expenses/${id}`;
  try {
    await deleteDoc(doc(db, 'expenses', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// 6. Bank Transactions
export async function saveBankTransactionToFirestore(b: BankTransaction) {
  const path = `bankTransactions/${b.id}`;
  try {
    await setDoc(doc(db, 'bankTransactions', b.id), cleanUndefined(b));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteBankTransactionFromFirestore(id: string) {
  const path = `bankTransactions/${id}`;
  try {
    await deleteDoc(doc(db, 'bankTransactions', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// 7. Visit Logs
export async function saveUserVisitLogToFirestore(log: UserVisitLog) {
  const path = `userVisitLogs/${log.id}`;
  try {
    await setDoc(doc(db, 'userVisitLogs', log.id), cleanUndefined(log));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// 8. Custom Logo Syncing
export async function saveLogoToFirestore(logoBase64: string) {
  const path = 'system_config/association_logo';
  try {
    await setDoc(doc(db, 'system_config', 'association_logo'), { logoBase64 });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// 9. Custom Accounting Period Labels Syncing
export async function savePeriodLabelsToFirestore(labels: PeriodLabelsConfig) {
  const path = 'system_config/period_labels';
  try {
    await setDoc(doc(db, 'system_config', 'period_labels'), cleanUndefined(labels));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
