import React, { useState, useEffect } from 'react';
import { 
  LayoutDashboard, 
  Users, 
  Coins, 
  ArrowDownUp, 
  Building2, 
  FileSpreadsheet, 
  Calendar,
  Wallet,
  Menu,
  X,
  Award,
  Maximize2,
  Smartphone,
  Download,
  Upload,
  Sparkles,
  Info,
  ExternalLink,
  Copy,
  Check,
  Share2,
  Settings,
  Trash2,
  Image as ImageIcon,
  Edit,
  Languages,
  RotateCcw,
  Database,
  ShieldAlert,
  ShieldCheck,
  Save,
  LogOut,
  Home,
  Plus,
  ArrowLeft
} from 'lucide-react';
import { 
  Member, 
  DepositTransaction, 
  LoanTransaction, 
  IncomeTransaction, 
  ExpenseTransaction, 
  BankTransaction,
  PeriodType,
  UserVisitLog,
  PeriodLabelsConfig
} from './types';
import { 
  initialMembers, 
  initialDeposits, 
  initialLoans, 
  initialIncomes, 
  initialExpenses, 
  initialBankTransactions 
} from './mockData';
import { 
  calculateSummary, 
  toBanglaNumber, 
  formatBengaliCurrency, 
  getDigitalIdForMember,
  DEFAULT_PERIOD_LABELS,
  getPeriodLabels,
  savePeriodLabelsLocal,
  formatPeriodLabel
} from './utils';
import { 
  db, 
  onSnapshot, 
  collection, 
  doc,
  OperationType, 
  handleFirestoreError,
  signInPromise,
  seedInitialDataIfDbEmpty,
  createOrUpdateMemberInFirestore,
  deleteMemberFromFirestore,
  saveDepositToFirestore,
  deleteDepositFromFirestore,
  saveLoanToFirestore,
  deleteLoanFromFirestore,
  saveIncomeToFirestore,
  deleteIncomeFromFirestore,
  saveExpenseToFirestore,
  deleteExpenseFromFirestore,
  saveBankTransactionToFirestore,
  deleteBankTransactionFromFirestore,
  clearAllDatabaseAndReset,
  wipeAllDatabaseCompletely,
  restoreAllDataToFirestore,
  saveUserVisitLogToFirestore,
  saveLogoToFirestore,
  savePeriodLabelsToFirestore
} from './firebase';
const shmLogo = '/icon.svg';

// Import components
import Dashboard from './components/Dashboard';
import Members from './components/Members';
import Loans from './components/Loans';
import Transactions from './components/Transactions';
import Bank from './components/Bank';
import Reports from './components/Reports';
import DataManager from './components/DataManager';
import Login from './components/Login';

export default function App() {
  // Authentication states
  const [userRole, setUserRole] = useState<'admin' | 'member' | null>(() => {
    const saved = localStorage.getItem('sh_user_role');
    return (saved === 'admin' || saved === 'member') ? saved : null;
  });
  const [loggedInMemberId, setLoggedInMemberId] = useState<string | null>(() => {
    return localStorage.getItem('sh_logged_in_member_id');
  });

  const recordVisitLog = async (role: 'admin' | 'member', mId: string | null) => {
    try {
      const now = new Date();
      const id = now.getTime() + '_' + Math.random().toString(36).substring(2, 6);
      
      let uName = 'সর্বোচ্চ অ্যাডমিন';
      if (role === 'member' && mId) {
        const savedMembersStr = localStorage.getItem('sh_members');
        const list: Member[] = savedMembersStr ? JSON.parse(savedMembersStr) : [];
        const found = list.find(m => m.id === mId);
        uName = found ? found.name : `সদস্য আইডি: ${mId}`;
      }
      
      const logEntry: UserVisitLog = {
        id,
        userRole: role === 'admin' ? 'এডমিন (Admin)' : 'সাধারণ সদস্য (Member)',
        userId: mId || 'admin',
        userName: uName,
        date: now.toLocaleString('bn-BD', { hour12: true }) + ' (' + now.toISOString().split('T')[0] + ')',
        userAgent: navigator.userAgent.substring(0, 300)
      };
      
      await saveUserVisitLogToFirestore(logEntry);
    } catch (e) {
      console.error('Failed to save visit log:', e);
    }
  };

  useEffect(() => {
    if (userRole && !sessionStorage.getItem('sh_session_visit_logged_23')) {
      sessionStorage.setItem('sh_session_visit_logged_23', 'true');
      recordVisitLog(userRole, loggedInMemberId);
    }
  }, [userRole, loggedInMemberId]);

  const handleLogin = (role: 'admin' | 'member', memberId: string | null) => {
    setUserRole(role);
    setLoggedInMemberId(memberId);
    localStorage.setItem('sh_user_role', role);
    if (memberId) {
      localStorage.setItem('sh_logged_in_member_id', memberId);
    } else {
      localStorage.removeItem('sh_logged_in_member_id');
    }
    sessionStorage.setItem('sh_session_visit_logged_23', 'true');
    recordVisitLog(role, memberId);
  };

  const handleLogout = () => {
    setUserRole(null);
    setLoggedInMemberId(null);
    localStorage.removeItem('sh_user_role');
    localStorage.removeItem('sh_logged_in_member_id');
    sessionStorage.removeItem('sh_session_visit_logged_23');
    // Clear all local cache collections on logout to prevent stale or conflicting data views,
    // and force a clean reload so the next login can download fresh synchronized data from Firestore
    localStorage.removeItem('sh_members');
    localStorage.removeItem('sh_deposits');
    localStorage.removeItem('sh_loans');
    localStorage.removeItem('sh_incomes');
    localStorage.removeItem('sh_expenses');
    localStorage.removeItem('sh_bank_transactions');
    window.location.reload();
  };

  // Navigation drawer toggle (used on both desktop & mobile like the reference layout)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [quickPostSignal, setQuickPostSignal] = useState(0);

  // Confirmation state for iframe sandbox safety
  const [isResetConfirming, setIsResetConfirming] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetType, setResetType] = useState<'factory' | 'wipe' | null>(null);
  const [resetConfirmText, setResetConfirmText] = useState('');

  // Core accounting states with lazy LocalStorage loading
  const [members, setMembers] = useState<Member[]>(() => {
    const saved = localStorage.getItem('sh_members');
    const hasSeeded = localStorage.getItem('sh_seeded_data_23_v2') === 'true';
    if (!hasSeeded) {
      localStorage.setItem('sh_seeded_data_23_v2', 'true');
      localStorage.setItem('sh_members', JSON.stringify(initialMembers));
      localStorage.setItem('sh_deposits', JSON.stringify(initialDeposits));
      localStorage.setItem('sh_loans', JSON.stringify(initialLoans));
      localStorage.setItem('sh_incomes', JSON.stringify(initialIncomes));
      localStorage.setItem('sh_expenses', JSON.stringify(initialExpenses));
      localStorage.setItem('sh_bank_transactions', JSON.stringify(initialBankTransactions));
      return initialMembers;
    }
    try {
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error('Error parsing sh_members from localStorage:', e);
      return [];
    }
  });

  const [deposits, setDeposits] = useState<DepositTransaction[]>(() => {
    const saved = localStorage.getItem('sh_deposits');
    const hasSeeded = localStorage.getItem('sh_seeded_data_23_v2') === 'true';
    if (!hasSeeded) {
      return initialDeposits;
    }
    try {
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error('Error parsing sh_deposits from localStorage:', e);
      return [];
    }
  });

  const [loans, setLoans] = useState<LoanTransaction[]>(() => {
    const saved = localStorage.getItem('sh_loans');
    const hasSeeded = localStorage.getItem('sh_seeded_data_23_v2') === 'true';
    if (!hasSeeded) {
      return initialLoans;
    }
    try {
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error('Error parsing sh_loans from localStorage:', e);
      return [];
    }
  });

  const [incomes, setIncomes] = useState<IncomeTransaction[]>(() => {
    const saved = localStorage.getItem('sh_incomes');
    const hasSeeded = localStorage.getItem('sh_seeded_data_23_v2') === 'true';
    if (!hasSeeded) {
      return initialIncomes;
    }
    try {
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error('Error parsing sh_incomes from localStorage:', e);
      return [];
    }
  });

  const [expenses, setExpenses] = useState<ExpenseTransaction[]>(() => {
    const saved = localStorage.getItem('sh_expenses');
    const hasSeeded = localStorage.getItem('sh_seeded_data_23_v2') === 'true';
    if (!hasSeeded) {
      return initialExpenses;
    }
    try {
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error('Error parsing sh_expenses from localStorage:', e);
      return [];
    }
  });

  const [bankTransactions, setBankTransactions] = useState<BankTransaction[]>(() => {
    const saved = localStorage.getItem('sh_bank_transactions');
    const hasSeeded = localStorage.getItem('sh_seeded_data_23_v2') === 'true';
    if (!hasSeeded) {
      return initialBankTransactions;
    }
    try {
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error('Error parsing sh_bank_transactions from localStorage:', e);
      return [];
    }
  });

  // Global Language State (either 'bn' or 'en')
  const [language, setLanguage] = useState<'bn' | 'en'>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('sh_language');
      return (saved === 'en' || saved === 'bn') ? saved : 'bn';
    }
    return 'bn';
  });

  // Global Navigation panel active tab & history stack for Back button
  const [activeTab, _setActiveTab] = useState<'dashboard' | 'members' | 'loans' | 'transactions' | 'bank' | 'reports' | 'data_manager' | 'settings'>('dashboard');
  const [tabHistory, setTabHistory] = useState<Array<'dashboard' | 'members' | 'loans' | 'transactions' | 'bank' | 'reports' | 'data_manager' | 'settings'>>([]);
  const [reportsCategoryTab, setReportsCategoryTab] = useState<'easy_report' | 'statement' | 'comparison' | 'members_summary' | 'dual_period_savings'>('easy_report');

  const handleNavigateToReports = (subtab: 'easy_report' | 'statement' | 'comparison' | 'members_summary' | 'dual_period_savings') => {
    setReportsCategoryTab(subtab);
    setActiveTab('reports');
  };

  const setActiveTab = React.useCallback((value: React.SetStateAction<'dashboard' | 'members' | 'loans' | 'transactions' | 'bank' | 'reports' | 'data_manager' | 'settings'>) => {
    _setActiveTab((prev) => {
      const next = typeof value === 'function' ? (value as Function)(prev) : value;
      if (prev !== next) {
        setTabHistory((hist) => (next === 'dashboard' ? [] : [...hist.slice(-14), prev]));
        if (typeof window !== 'undefined' && window.history) {
          window.history.pushState({ activeTab: next }, '');
        }
      }
      return next;
    });
  }, []);

  const handleExitToPreviousTab = React.useCallback(() => {
    setIsMobileMenuOpen(false);
    if (tabHistory.length > 0) {
      const prevTab = tabHistory[tabHistory.length - 1];
      setTabHistory((hist) => hist.slice(0, -1));
      _setActiveTab(prevTab);
    } else {
      _setActiveTab('dashboard');
    }
  }, [tabHistory]);

  const handleExitToHome = React.useCallback(() => {
    setIsMobileMenuOpen(false);
    setTabHistory([]);
    _setActiveTab('dashboard');
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.history) {
      if (!window.history.state || typeof window.history.state.activeTab !== 'string') {
        window.history.replaceState({ activeTab: activeTab }, '');
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    
    const handlePopState = (e: PopStateEvent) => {
      const state = e.state;
      if (state && typeof state.activeTab === 'string') {
        _setActiveTab(state.activeTab as any);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  // Chronological period selector filter & editable period display labels
  const [selectedPeriod, setSelectedPeriod] = useState<'all' | PeriodType>('all');
  const [periodLabels, setPeriodLabels] = useState<PeriodLabelsConfig>(() => getPeriodLabels());
  const [isPeriodEditorOpen, setIsPeriodEditorOpen] = useState(false);
  const [draftPeriodLabels, setDraftPeriodLabels] = useState<PeriodLabelsConfig>(() => getPeriodLabels());
  const [isSavingPeriodLabels, setIsSavingPeriodLabels] = useState(false);

  const openPeriodEditor = () => {
    setDraftPeriodLabels({ ...periodLabels });
    setIsPeriodEditorOpen(true);
  };

  const handleSavePeriodLabels = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned: PeriodLabelsConfig = {
      allTitle: draftPeriodLabels.allTitle.trim() || DEFAULT_PERIOD_LABELS.allTitle,
      allShort: draftPeriodLabels.allShort.trim() || DEFAULT_PERIOD_LABELS.allShort,
      priorTitle: draftPeriodLabels.priorTitle.trim() || DEFAULT_PERIOD_LABELS.priorTitle,
      priorShort: draftPeriodLabels.priorShort.trim() || DEFAULT_PERIOD_LABELS.priorShort,
      priorDesc: draftPeriodLabels.priorDesc.trim(),
      sinceTitle: draftPeriodLabels.sinceTitle.trim() || DEFAULT_PERIOD_LABELS.sinceTitle,
      sinceShort: draftPeriodLabels.sinceShort.trim() || DEFAULT_PERIOD_LABELS.sinceShort,
      sinceDesc: draftPeriodLabels.sinceDesc.trim(),
      updatedAt: new Date().toISOString()
    };
    setIsSavingPeriodLabels(true);
    try {
      setPeriodLabels(cleaned);
      savePeriodLabelsLocal(cleaned);
      await savePeriodLabelsToFirestore(cleaned);
      setIsPeriodEditorOpen(false);
      setSettingsFeedback({
        type: 'success',
        text: language === 'en' ? 'Period names updated successfully!' : 'সময়কালের নাম ও বিবরণ সফলভাবে সংরক্ষণ করা হয়েছে!'
      });
      setTimeout(() => setSettingsFeedback(null), 3500);
    } catch (err) {
      console.error('Failed to save period labels:', err);
      setIsPeriodEditorOpen(false);
    } finally {
      setIsSavingPeriodLabels(false);
    }
  };

  const handleResetPeriodLabels = async () => {
    const resetVal: PeriodLabelsConfig = {
      ...DEFAULT_PERIOD_LABELS,
      updatedAt: new Date().toISOString()
    };
    setDraftPeriodLabels(resetVal);
    setPeriodLabels(resetVal);
    savePeriodLabelsLocal(resetVal);
    try {
      await savePeriodLabelsToFirestore(resetVal);
    } catch (err) {
      console.error('Failed to reset period labels:', err);
    }
  };

  const [logoUrl, setLogoUrl] = useState<string>(() => {
    return (typeof window !== 'undefined' && localStorage.getItem('sh_custom_logo')) || '/icon.svg';
  });

  // Dynamic Settings states
  const [managedCategory, setManagedCategory] = useState<'members' | 'deposits' | 'loans' | 'transactions' | 'bank'>('members');
  const [settingsSearchText, setSettingsSearchText] = useState('');
  const [editingItem, setEditingItem] = useState<{ category: 'members' | 'deposits' | 'loans' | 'transactions' | 'bank'; id: string; data: any } | null>(null);
  const [deleteConfirmItem, setDeleteConfirmItem] = useState<{ category: 'members' | 'deposits' | 'loans' | 'transactions' | 'bank'; id: string; label: string } | null>(null);
  const [resetPasswordInput, setResetPasswordInput] = useState('');
  const [settingsFeedback, setSettingsFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [inputTextCode, setInputTextCode] = useState('');
  const [visitLogs, setVisitLogs] = useState<UserVisitLog[]>([]);

  // User Security Settings and Credentials modification states
  const [adminUsername, setAdminUsername] = useState(() => localStorage.getItem('sh_admin_username') || 'admin');
  const [adminPassword, setAdminPassword] = useState(() => localStorage.getItem('sh_admin_password') || 'admin');
  const [selectedMemberForPassEdit, setSelectedMemberForPassEdit] = useState('');
  const [editedMemberPass, setEditedMemberPass] = useState('');
  const [editedMemberUsername, setEditedMemberUsername] = useState('');

  // PWA installation state with automatic install trigger on interaction
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isInIframe, setIsInIframe] = useState(false);

  useEffect(() => {
    // Check if running in PWA (standalone) mode
    const isMStandalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone;
    setIsStandalone(!!isMStandalone);
    setIsInIframe(window.self !== window.top);

    const handleBeforeInstallPrompt = (e: any) => {
      // Prevent standard browser display
      e.preventDefault();
      setDeferredPrompt(e);
      // Immediately prompt if supported by browser/device settings
      try {
        e.prompt();
      } catch (err) {
        console.log('PWA initial direct prompt request tried:', err);
      }
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      console.log('App install sequence completed.');
    };

    // On user tap/click anywhere, if we have a prompt waiting, automatically invoke it
    const handleAutoPromptOnTap = () => {
      setDeferredPrompt((currentPrompt: any) => {
        if (currentPrompt) {
          try {
            currentPrompt.prompt();
            currentPrompt.userChoice.then((choice: any) => {
              console.log('PWA automatic installation prompt outcome:', choice.outcome);
            });
          } catch (err) {
             console.log('Automatic prompt on interaction failed:', err);
          }
          return null; // Consume event trigger
        }
        return currentPrompt;
      });
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('click', handleAutoPromptOnTap);
    window.addEventListener('touchstart', handleAutoPromptOnTap);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('click', handleAutoPromptOnTap);
      window.removeEventListener('touchstart', handleAutoPromptOnTap);
    };
  }, []);

  // Listen to Firestore updates live in real-time
  useEffect(() => {
    // Ensure the database is safely seeded on first-time setup ONLY if it is completely empty.
    // This is non-destructive and will never wipe or reset existing data.
    signInPromise.then(async () => {
      try {
        await seedInitialDataIfDbEmpty(
          initialMembers, 
          initialDeposits,
          initialLoans,
          initialIncomes,
          initialExpenses,
          initialBankTransactions
        );
      } catch (error) {
        console.error('Failed to run safe database seed check:', error);
      }
    });

    // Subscriptions to the 6 main tables with JSON-formatted permission handlers
    const unsubMembers = onSnapshot(collection(db, 'members'), (snapshot) => {
      const data: Member[] = [];
      snapshot.forEach(doc => {
        data.push(doc.data() as Member);
      });
      data.sort((a, b) => a.id.localeCompare(b.id, 'bn'));
      setMembers(data);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'members');
    });

    const unsubDeposits = onSnapshot(collection(db, 'deposits'), (snapshot) => {
      const data: DepositTransaction[] = [];
      snapshot.forEach(doc => {
        data.push(doc.data() as DepositTransaction);
      });
      setDeposits(data);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'deposits');
    });

    const unsubLoans = onSnapshot(collection(db, 'loans'), (snapshot) => {
      const data: LoanTransaction[] = [];
      snapshot.forEach(doc => {
        data.push(doc.data() as LoanTransaction);
      });
      setLoans(data);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'loans');
    });

    const unsubIncomes = onSnapshot(collection(db, 'incomes'), (snapshot) => {
      const data: IncomeTransaction[] = [];
      snapshot.forEach(doc => {
        data.push(doc.data() as IncomeTransaction);
      });
      setIncomes(data);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'incomes');
    });

    const unsubExpenses = onSnapshot(collection(db, 'expenses'), (snapshot) => {
      const data: ExpenseTransaction[] = [];
      snapshot.forEach(doc => {
        data.push(doc.data() as ExpenseTransaction);
      });
      setExpenses(data);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'expenses');
    });

    const unsubBank = onSnapshot(collection(db, 'bankTransactions'), (snapshot) => {
      const data: BankTransaction[] = [];
      snapshot.forEach(doc => {
        data.push(doc.data() as BankTransaction);
      });
      setBankTransactions(data);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'bankTransactions');
    });

    const unsubVisits = onSnapshot(collection(db, 'userVisitLogs'), (snapshot) => {
      const data: UserVisitLog[] = [];
      snapshot.forEach(doc => {
        data.push(doc.data() as UserVisitLog);
      });
      // Sort on date desc or id desc
      data.sort((a, b) => b.id.localeCompare(a.id));
      setVisitLogs(data);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'userVisitLogs');
    });

    const unsubLogo = onSnapshot(doc(db, 'system_config', 'association_logo'), (docSnap) => {
      if (docSnap.exists()) {
        const customLogo = docSnap.data().logoBase64;
        if (customLogo) {
          localStorage.setItem('sh_custom_logo', customLogo);
          setLogoUrl(customLogo);
        }
      }
    }, (error) => {
      console.warn('Could not load custom logo from firestore:', error);
    });

    const unsubPeriodLabels = onSnapshot(doc(db, 'system_config', 'period_labels'), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data() as Partial<PeriodLabelsConfig>;
        const merged: PeriodLabelsConfig = {
          ...DEFAULT_PERIOD_LABELS,
          ...data
        };
        savePeriodLabelsLocal(merged);
        setPeriodLabels(merged);
      }
    }, (error) => {
      console.warn('Could not load period labels from firestore:', error);
    });

    return () => {
      unsubMembers();
      unsubDeposits();
      unsubLoans();
      unsubIncomes();
      unsubExpenses();
      unsubBank();
      unsubVisits();
      unsubLogo();
      unsubPeriodLabels();
    };
  }, []);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setSettingsFeedback({
        type: 'error',
        text: language === 'en' ? 'Please select a valid image file!' : 'অনুগ্রহ করে একটি সঠিক ছবি নির্বাচন করুন!'
      });
      setTimeout(() => setSettingsFeedback(null), 3500);
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 180;
        const MAX_HEIGHT = 180;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressedBase64 = canvas.toDataURL('image/jpeg', 0.85);
          
          saveLogoToFirestore(compressedBase64).then(() => {
            setLogoUrl(compressedBase64);
            localStorage.setItem('sh_custom_logo', compressedBase64);
            setSettingsFeedback({
              type: 'success',
              text: language === 'en' ? 'Association logo updated successfully!' : 'সমিতির লোগো সফলভাবে পরিবর্তন করা হয়েছে!'
            });
            setTimeout(() => setSettingsFeedback(null), 3500);
          }).catch(err => {
            console.error('Failed to save custom logo to firestore:', err);
            setLogoUrl(compressedBase64);
            localStorage.setItem('sh_custom_logo', compressedBase64);
          });
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleResetLogo = async () => {
    if (window.confirm(language === 'en' ? 'Reset to default logo?' : 'আপনি কি লোগোটি রিসেট করে আগের ডিফল্ট লোগোতে ফিরে যেতে চান?')) {
      try {
        await saveLogoToFirestore('/icon.svg');
        localStorage.removeItem('sh_custom_logo');
        setLogoUrl('/icon.svg');
        setSettingsFeedback({
          type: 'success',
          text: language === 'en' ? 'Logo reset to default.' : 'লোগো সফলভাবে রিসেট করা হয়েছে।'
        });
        setTimeout(() => setSettingsFeedback(null), 3000);
      } catch (err) {
        console.error('Failed to reset logo:', err);
      }
    }
  };

  const getAppUrl = (): string => {
    let origin = window.location.origin;
    // Always trust the active running origin, whether it is -dev- or localhost or -pre-
    if (origin && origin !== 'null' && origin !== 'http://localhost:3000') {
      if (origin.includes('-dev-')) {
        origin = origin.replace('-dev-', '-pre-');
      }
      return origin;
    }
    // Fallback to the active shared app preview URL where the user installs from
    return "https://ais-pre-kzcntyz4bqnfp62zb7es3y-750034224934.asia-southeast1.run.app";
  };

  const [copied, setCopied] = useState(false);
  const handleCopyLink = () => {
    const appUrl = getAppUrl();
    navigator.clipboard.writeText(appUrl)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch((err) => {
        // Fallback for copy
        const el = document.createElement('textarea');
        el.value = appUrl;
        el.setAttribute('readonly', '');
        el.style.position = 'absolute';
        el.style.left = '-9999px';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      });
  };

  // Persisting state adjustments
  useEffect(() => {
    localStorage.setItem('sh_members', JSON.stringify(members));
  }, [members]);

  useEffect(() => {
    localStorage.setItem('sh_deposits', JSON.stringify(deposits));
  }, [deposits]);

  useEffect(() => {
    localStorage.setItem('sh_loans', JSON.stringify(loans));
  }, [loans]);

  useEffect(() => {
    localStorage.setItem('sh_incomes', JSON.stringify(incomes));
  }, [incomes]);

  useEffect(() => {
    localStorage.setItem('sh_expenses', JSON.stringify(expenses));
  }, [expenses]);

  useEffect(() => {
    localStorage.setItem('sh_bank_transactions', JSON.stringify(bankTransactions));
  }, [bankTransactions]);

  // Unified State Insertion actions
  const handleAddMember = async (member: Member) => {
    setMembers(prev => [...prev, member]);
    await createOrUpdateMemberInFirestore(member);
  };

  const handleUpdateMember = async (updatedMember: Member) => {
    setMembers(prev => prev.map(m => m.id === updatedMember.id ? updatedMember : m));
    await createOrUpdateMemberInFirestore(updatedMember);
  };

  const handleAddDeposit = async (deposit: Omit<DepositTransaction, 'id'>) => {
    const newId = `dep-${Date.now()}`;
    const newDeposit = { ...deposit, id: newId };
    setDeposits(prev => [...prev, newDeposit]);
    await saveDepositToFirestore(newDeposit);
  };

  const handleAddLoan = async (loan: Omit<LoanTransaction, 'id'>) => {
    const newId = `loan-${Date.now()}`;
    const newLoan = { ...loan, id: newId };
    setLoans(prev => [...prev, newLoan]);
    await saveLoanToFirestore(newLoan);
  };

  const handleAddIncome = async (income: Omit<IncomeTransaction, 'id'>) => {
    const newId = `inc-${Date.now()}`;
    const newIncome = { ...income, id: newId };
    setIncomes(prev => [...prev, newIncome]);
    await saveIncomeToFirestore(newIncome);
  };

  const handleAddExpense = async (expense: Omit<ExpenseTransaction, 'id'>) => {
    const newId = `exp-${Date.now()}`;
    const newExpense = { ...expense, id: newId };
    setExpenses(prev => [...prev, newExpense]);
    await saveExpenseToFirestore(newExpense);
  };

  const handleAddBankTransaction = async (tx: Omit<BankTransaction, 'id'>) => {
    const newId = `bank-${Date.now()}`;
    const safeNote = (tx.note || '').trim() || (
      tx.type === 'deposit'
        ? 'ব্যাংক হিসাবে টাকা জমা'
        : tx.type === 'profit'
        ? 'ব্যাংক প্রদত্ত লভ্যাংশ'
        : 'ব্যাংক হিসাব থেকে ক্যাশ উত্তোলন'
    );
    const newTx: BankTransaction = {
      ...tx,
      id: newId,
      note: safeNote.slice(0, 500)
    };
    setBankTransactions(prev => [...prev, newTx]);
    await saveBankTransactionToFirestore(newTx);

    if (tx.type === 'profit') {
      const linkedIncomeId = `inc-${newId}`;
      const incomeNote = (tx.note || '').trim()
        ? `${tx.bankName} — ${(tx.note || '').trim()}`
        : `${tx.bankName} (ব্যাংক প্রদত্ত লভ্যাংশ)`;
      const linkedIncome: IncomeTransaction = {
        id: linkedIncomeId,
        category: 'ব্যাংক লভ্যাংশ প্রাপ্তি',
        amount: tx.amount,
        date: tx.date,
        period: tx.period,
        note: incomeNote.slice(0, 500)
      };
      setIncomes(prev => [...prev, linkedIncome]);
      await saveIncomeToFirestore(linkedIncome);
    }
  };

  const handleBatchImport = async (importedMembers: Member[], importedDeposits: DepositTransaction[]) => {
    // 1. Idempotently add or update members in list
    setMembers(prev => {
      const merged = [...prev];
      importedMembers.forEach(im => {
        const idx = merged.findIndex(m => m.id === im.id);
        if (idx >= 0) {
          merged[idx] = { ...merged[idx], ...im };
        } else {
          merged.push(im);
        }
      });
      return merged;
    });

    // Write to firestore
    for (const im of importedMembers) {
      await createOrUpdateMemberInFirestore(im);
    }

    // 2. Safely merge old prior deposits without duplicates
    setDeposits(prev => {
      const importedIds = new Set(importedMembers.map(im => im.id));
      const filtered = prev.filter(d => !(d.period === 'prior' && d.note.includes('পুরাতন আমানত (এক্সেল ইমপোর্ট)') && importedIds.has(d.memberId)));
      return [...filtered, ...importedDeposits];
    });

    // Write to firestore
    for (const idep of importedDeposits) {
      await saveDepositToFirestore(idep);
    }
  };

  const handleDeleteMemberDirectly = async (id: string) => {
    await handleDeleteSettingsItem('members', id);
  };

  const handleUpdateDeposit = async (id: string, updatedData: any) => {
    setDeposits(prev => prev.map(d => d.id === id ? { ...d, ...updatedData } : d));
    const found = deposits.find(d => d.id === id);
    if (found) {
      await saveDepositToFirestore({ ...found, ...updatedData });
    }
  };

  const handleDeleteDeposit = async (id: string) => {
    setDeposits(prev => prev.filter(d => d.id !== id));
    await deleteDepositFromFirestore(id);
  };

  const handleUpdateLoan = async (id: string, updatedData: any) => {
    setLoans(prev => prev.map(l => l.id === id ? { ...l, ...updatedData } : l));
    const found = loans.find(l => l.id === id);
    if (found) {
      await saveLoanToFirestore({ ...found, ...updatedData });
    }
  };

  const handleDeleteLoan = async (id: string) => {
    setLoans(prev => prev.filter(l => l.id !== id));
    await deleteLoanFromFirestore(id);
  };

  const handleUpdateIncome = async (id: string, updatedData: any) => {
    setIncomes(prev => prev.map(i => i.id === id ? { ...i, ...updatedData } : i));
    const found = incomes.find(i => i.id === id);
    if (found) {
      await saveIncomeToFirestore({ ...found, ...updatedData });
    }
    if (id.startsWith('inc-bank-')) {
      const linkedBankId = id.replace(/^inc-/, '');
      const linkedBank = bankTransactions.find(b => b.id === linkedBankId && b.type === 'profit');
      if (linkedBank) {
        const bankUpdates: Partial<BankTransaction> = {};
        if (updatedData.amount !== undefined) bankUpdates.amount = updatedData.amount;
        if (updatedData.date !== undefined) bankUpdates.date = updatedData.date;
        if (updatedData.period !== undefined) bankUpdates.period = updatedData.period;
        if (updatedData.note !== undefined) bankUpdates.note = String(updatedData.note).slice(0, 500);
        const updatedBank = { ...linkedBank, ...bankUpdates };
        setBankTransactions(prev => prev.map(b => b.id === linkedBankId ? updatedBank : b));
        await saveBankTransactionToFirestore(updatedBank);
      }
    }
  };

  const handleDeleteIncome = async (id: string) => {
    setIncomes(prev => prev.filter(i => i.id !== id));
    await deleteIncomeFromFirestore(id);
    if (id.startsWith('inc-bank-')) {
      const linkedBankId = id.replace(/^inc-/, '');
      const linkedBank = bankTransactions.find(b => b.id === linkedBankId && b.type === 'profit');
      if (linkedBank) {
        setBankTransactions(prev => prev.filter(b => b.id !== linkedBankId));
        await deleteBankTransactionFromFirestore(linkedBankId);
      }
    }
  };

  const handleUpdateExpense = async (id: string, updatedData: any) => {
    setExpenses(prev => prev.map(e => e.id === id ? { ...e, ...updatedData } : e));
    const found = expenses.find(e => e.id === id);
    if (found) {
      await saveExpenseToFirestore({ ...found, ...updatedData });
    }
  };

  const handleDeleteExpense = async (id: string) => {
    setExpenses(prev => prev.filter(e => e.id !== id));
    await deleteExpenseFromFirestore(id);
  };

  const handleUpdateBankTransaction = async (id: string, updatedData: Partial<BankTransaction>) => {
    const found = bankTransactions.find(b => b.id === id);
    if (!found) return;
    const mergedBank: BankTransaction = {
      ...found,
      ...updatedData,
      id,
      note: String((updatedData.note !== undefined ? updatedData.note : found.note) || '').slice(0, 500)
    };
    setBankTransactions(prev => prev.map(b => b.id === id ? mergedBank : b));
    await saveBankTransactionToFirestore(mergedBank);

    const linkedIncomeId = `inc-${id}`;
    if (mergedBank.type === 'profit') {
      const existingInc = incomes.find(i => i.id === linkedIncomeId);
      const incomeNote = mergedBank.note
        ? `${mergedBank.bankName} — ${mergedBank.note}`
        : `${mergedBank.bankName} (ব্যাংক প্রদত্ত লভ্যাংশ)`;
      const syncedIncome: IncomeTransaction = {
        id: linkedIncomeId,
        category: existingInc?.category || 'ব্যাংক লভ্যাংশ প্রাপ্তি',
        amount: mergedBank.amount,
        date: mergedBank.date,
        period: mergedBank.period,
        note: incomeNote.slice(0, 500)
      };
      setIncomes(prev =>
        prev.some(i => i.id === linkedIncomeId)
          ? prev.map(i => i.id === linkedIncomeId ? syncedIncome : i)
          : [...prev, syncedIncome]
      );
      await saveIncomeToFirestore(syncedIncome);
    } else if (incomes.some(i => i.id === linkedIncomeId)) {
      setIncomes(prev => prev.filter(i => i.id !== linkedIncomeId));
      await deleteIncomeFromFirestore(linkedIncomeId);
    }
  };

  const handleDeleteBankTransaction = async (id: string) => {
    setBankTransactions(prev => prev.filter(b => b.id !== id));
    await deleteBankTransactionFromFirestore(id);
    const linkedIncomeId = `inc-${id}`;
    if (incomes.some(i => i.id === linkedIncomeId)) {
      setIncomes(prev => prev.filter(i => i.id !== linkedIncomeId));
      await deleteIncomeFromFirestore(linkedIncomeId);
    }
  };

  // State calculations for the current filtered reporting time
  const currentSummary = calculateSummary(selectedPeriod, deposits, loans, incomes, expenses, bankTransactions);

  // Menu checklist
  const menuItems = [
    { id: 'dashboard', label: language === 'en' ? 'Dashboard' : 'ড্যাশবোর্ড', icon: LayoutDashboard },
    { id: 'members', label: language === 'en' ? 'Members Ledger' : 'সদস্য খতিয়ান (সঞ্চয়)', icon: Users },
    { id: 'loans', label: language === 'en' ? 'One-Time Loans' : 'এককালীন ঋণ ব্যবস্থাপনা', icon: Coins },
    { id: 'transactions', label: language === 'en' ? 'Income & Expenses' : 'আয় ও ব্যয় পোস্টিং', icon: ArrowDownUp },
    { id: 'bank', label: language === 'en' ? 'Bank Accounts' : 'ব্যাংক হিসাব', icon: Building2 },
    { id: 'reports', label: language === 'en' ? 'Reports & Statements' : 'আয়-ব্যয় ও সহজ রিপোর্ট', icon: FileSpreadsheet },
    { id: 'data_manager', label: language === 'en' ? 'All Data Control' : 'সকল তথ্য ব্যবস্থাপনা', icon: Database },
    { id: 'settings', label: language === 'en' ? 'System Settings' : 'সেটিংস ও তথ্য সংশোধন ⚙️', icon: Settings },
  ] as const;

  // Clear simulated data back to initial to assist testing easily
  const executeResetData = async () => {
    setIsResetConfirming(false);
    setSettingsFeedback({
      type: 'success',
      text: language === 'en' ? 'Resetting database, please wait...' : 'তথ্য মাস্টার রিসেট হচ্ছে, অনুগ্রহ করে অপেক্ষা করুন...'
    });
    
    try {
      localStorage.clear();
      localStorage.setItem('sh_language', 'bn');
      setLanguage('bn');
      setMembers(initialMembers);
      setDeposits(initialDeposits);
      setLoans(initialLoans);
      setIncomes(initialIncomes);
      setExpenses(initialExpenses);
      setBankTransactions(initialBankTransactions);
      
      await clearAllDatabaseAndReset(initialMembers, initialDeposits);
      
      setSettingsFeedback({
        type: 'success',
        text: 'সদস্য তহবিল সফলভাবে ফ্যাক্টরি রিসেট সম্পন্ন হয়েছে!'
      });
    } catch (error) {
      console.error('Master reset error:', error);
      setSettingsFeedback({
        type: 'success',
        text: 'মাস্টার রিসেট সম্পন্ন হয়েছে!'
      });
    }
    setTimeout(() => setSettingsFeedback(null), 5000);
  };

  const executeWipeAllCompletely = async () => {
    setSettingsFeedback({
      type: 'success',
      text: language === 'en' ? 'Wiping all database records...' : 'ডাটাবেজ থেকে সকল তথ্য সম্পূর্ণ মুছে ফেলা হচ্ছে...'
    });

    try {
      localStorage.removeItem('sh_members');
      localStorage.removeItem('sh_deposits');
      localStorage.removeItem('sh_loans');
      localStorage.removeItem('sh_incomes');
      localStorage.removeItem('sh_expenses');
      localStorage.removeItem('sh_bank_transactions');
      localStorage.setItem('sh_seeded_data_23_v2', 'true');
      setMembers([]);
      setDeposits([]);
      setLoans([]);
      setIncomes([]);
      setExpenses([]);
      setBankTransactions([]);

      await wipeAllDatabaseCompletely();

      setSettingsFeedback({
        type: 'success',
        text: language === 'en' ? 'All records wiped out completely!' : 'সফলভাবে সকল ডাটা সম্পূর্ণ মুছে ফেলা হয়েছে!'
      });
    } catch (error) {
      console.error('Wipe error:', error);
      setSettingsFeedback({
        type: 'error',
        text: language === 'en' ? 'Error during database wipe' : 'ডাটা মুছতে ত্রুটি হয়েছে!'
      });
    }
    setTimeout(() => setSettingsFeedback(null), 5000);
  };

  const handleBackupData = () => {
    const backupObj = {
      appId: 'shamsul-huda-samity',
      members,
      deposits,
      loans,
      incomes,
      expenses,
      bankTransactions,
      created_at: new Date().toISOString()
    };
    const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(
      JSON.stringify(backupObj, null, 2)
    )}`;
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', jsonString);
    downloadAnchor.setAttribute('download', `sh_samity_backup_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    
    setSettingsFeedback({
      type: 'success',
      text: language === 'en' ? 'Database backup downloaded successfully!' : 'সমিতির সমস্ত হিসেবের ব্যাকআপ ফাইলটি সফলভাবে ডাউনলোড হয়েছে!'
    });
    setTimeout(() => setSettingsFeedback(null), 4000);
  };

  const handleCopyBackupCode = () => {
    try {
      const backupObj = {
        appId: 'shamsul-huda-samity',
        members,
        deposits,
        loans,
        incomes,
        expenses,
        bankTransactions,
        created_at: new Date().toISOString()
      };
      const jsonStr = JSON.stringify(backupObj);
      // UTF-8 safe base64 encoding
      const base64 = btoa(encodeURIComponent(jsonStr).replace(/%([0-9A-F]{2})/g, (match, p1) => {
        return String.fromCharCode(parseInt(p1, 16));
      }));
      
      navigator.clipboard.writeText(base64)
        .then(() => {
          setCopiedCode(true);
          setSettingsFeedback({
            type: 'success',
            text: language === 'en' ? 'Backup code copied to clipboard!' : 'ব্যাকআপ কোডটি ক্লিপবোর্ডে কপি হয়েছে! এবার এটি মেসেঞ্জার বা হোয়াটসঅ্যাপে আপনার ফোনে পাঠিয়ে দিন।'
          });
          setTimeout(() => {
            setCopiedCode(false);
            setSettingsFeedback(null);
          }, 5000);
        })
        .catch(() => {
          setSettingsFeedback({
            type: 'error',
            text: language === 'en' ? 'Failed to auto-copy, please use the download backup button.' : 'স্বয়ংক্রিয়ভাবে কপি করা যায়নি, দয়া করে ব্যাকআপ ফাইল ডাউনলোড বাটন ব্যবহার করুন।'
          });
          setTimeout(() => setSettingsFeedback(null), 4000);
        });
    } catch (err) {
      console.error(err);
    }
  };

  const handleRestoreFromCode = async (code: string) => {
    setBackupError(null);
    if (!code || !code.trim()) {
      setBackupError(language === 'en' ? 'Please paste a valid backup code.' : 'দয়া করে একটি সঠিক ব্যাকআপ কোড পেস্ট করুন।');
      return;
    }
    try {
      setSettingsFeedback({
        type: 'success',
        text: language === 'en' ? 'Restoring and synchronizing with server...' : 'কোড যাচাই ও ক্লাউড ডাটাবেজ সিঙ্ক করা হচ্ছে...'
      });
      // UTF-8 safe base64 decoding
      const decodedStr = decodeURIComponent(atob(code.trim()).split('').map((c) => {
        return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
      }).join(''));
      
      const data = JSON.parse(decodedStr);
      if (!data || typeof data !== 'object') {
        throw new Error('Invalid format');
      }
      if (!Array.isArray(data.members)) {
        setBackupError(language === 'en' ? 'Code does not contain a valid member list.' : 'ভুল ব্যাকআপ কোড! কোডটিতে কোনো বৈধ সদস্য খতিয়ান সূচি পাওয়া যায়নি।');
        setSettingsFeedback(null);
        return;
      }

      // Live update to cloud Firestore
      await restoreAllDataToFirestore(data);

      setMembers(data.members);
      if (Array.isArray(data.deposits)) setDeposits(data.deposits);
      if (Array.isArray(data.loans)) setLoans(data.loans);
      if (Array.isArray(data.incomes)) setIncomes(data.incomes);
      if (Array.isArray(data.expenses)) setExpenses(data.expenses);
      if (Array.isArray(data.bankTransactions)) setBankTransactions(data.bankTransactions);

      // Save to localStorage
      localStorage.setItem('sh_seeded_data_23_v2', 'true');
      localStorage.setItem('sh_members', JSON.stringify(data.members));
      if (Array.isArray(data.deposits)) localStorage.setItem('sh_deposits', JSON.stringify(data.deposits));
      if (Array.isArray(data.loans)) localStorage.setItem('sh_loans', JSON.stringify(data.loans));
      if (Array.isArray(data.incomes)) localStorage.setItem('sh_incomes', JSON.stringify(data.incomes));
      if (Array.isArray(data.expenses)) localStorage.setItem('sh_expenses', JSON.stringify(data.expenses));
      if (Array.isArray(data.bankTransactions)) localStorage.setItem('sh_bank_transactions', JSON.stringify(data.bankTransactions));

      setInputTextCode('');
      setSettingsFeedback({
        type: 'success',
        text: language === 'en' ? 'Data sync from code completed successfully!' : 'অভিনন্দন! ব্যাকআপ কোড থেকে সমিতির সকল পোস্টিং ক্লাউড ডাটাবেজে সফলভাবে সিঙ্ক ও লোড হয়েছে!'
      });
      setTimeout(() => setSettingsFeedback(null), 5000);
    } catch (err) {
      console.error(err);
      setBackupError(language === 'en' ? 'Invalid backup code format or server error. Please ensure you copied the entire code.' : 'ভুল কোড বা ক্লাউড সার্ভার ত্রুটি! দয়া করে নিশ্চিত করুন যে ব্যাকআপ কোডটি সঠিক ছিল।');
      setSettingsFeedback(null);
    }
  };

  const handleRestoreData = (event: React.ChangeEvent<HTMLInputElement>) => {
    setBackupError(null);
    const fileReader = new FileReader();
    const file = event.target.files?.[0];
    if (!file) return;

    fileReader.readAsText(file, "UTF-8");
    fileReader.onload = async (e) => {
      try {
        setSettingsFeedback({
          type: 'success',
          text: language === 'en' ? 'Uploading and restoring data to Cloud...' : 'ব্যাকআপ ফাইলটি ক্লাউড ডাটাবেজে আপলোড করা হচ্ছে...'
        });
        const content = e.target?.result;
        if (!content || typeof content !== 'string') {
          throw new Error('Empty or invalid content');
        }
        const data = JSON.parse(content);
        
        // Basic format confirmation
        if (!data || typeof data !== 'object') {
          throw new Error('Invalid format');
        }

        // Must at least contain members array
        if (!Array.isArray(data.members)) {
          setBackupError(language === 'en' ? 'Uploaded file does not contain a valid member list.' : 'ভুল ব্যাকআপ ফাইল! আপলোড করা ফাইলে কোনো বৈধ সদস্য খতিয়ান সূচি পাওয়া যায়নি।');
          setSettingsFeedback(null);
          return;
        }

        // Live update to cloud Firestore
        await restoreAllDataToFirestore(data);

        // Restore core state
        setMembers(data.members);
        if (Array.isArray(data.deposits)) setDeposits(data.deposits);
        if (Array.isArray(data.loans)) setLoans(data.loans);
        if (Array.isArray(data.incomes)) setIncomes(data.incomes);
        if (Array.isArray(data.expenses)) setExpenses(data.expenses);
        if (Array.isArray(data.bankTransactions)) setBankTransactions(data.bankTransactions);

        // Update localStorage
        localStorage.setItem('sh_seeded_data_23_v2', 'true');
        localStorage.setItem('sh_members', JSON.stringify(data.members));
        if (Array.isArray(data.deposits)) localStorage.setItem('sh_deposits', JSON.stringify(data.deposits));
        if (Array.isArray(data.loans)) localStorage.setItem('sh_loans', JSON.stringify(data.loans));
        if (Array.isArray(data.incomes)) localStorage.setItem('sh_incomes', JSON.stringify(data.incomes));
        if (Array.isArray(data.expenses)) localStorage.setItem('sh_expenses', JSON.stringify(data.expenses));
        if (Array.isArray(data.bankTransactions)) localStorage.setItem('sh_bank_transactions', JSON.stringify(data.bankTransactions));

        setSettingsFeedback({
          type: 'success',
          text: language === 'en' ? 'Database restored and synchronized successfully!' : 'চমৎকার! ব্যাকআপ থেকে সমিতির সকল পোস্টিং ও হিসাব সফলভাবে ক্লাউড ডাটাবেজে রিস্টোর করা হয়েছে!'
        });
        setTimeout(() => setSettingsFeedback(null), 5000);
      } catch (err) {
        console.error(err);
        setBackupError(language === 'en' ? 'Error parsing or uploading backup file. Ensure it is a valid json file.' : 'ডিভাইস ফাইল রিডিং বা ক্লাউড আপলোড ত্রুটি! দয়া করে সঠিক ও অখণ্ড ব্যাকআপ (.json) ফাইলটি সিলেক্ট করুন।');
        setSettingsFeedback(null);
      }
    };
  };

  const handleDeleteSettingsItem = async (category: 'members' | 'deposits' | 'loans' | 'transactions' | 'bank', id: string) => {
    if (category === 'members') {
      setMembers(prev => prev.filter(m => m.id !== id));
      setDeposits(prev => prev.filter(d => d.memberId !== id));
      setLoans(prev => prev.filter(l => l.memberId !== id));
      await deleteMemberFromFirestore(id);
      
      // Delete associated deposits and loans to keep database consistent
      const associatedDeps = deposits.filter(d => d.memberId === id);
      for (const d of associatedDeps) {
        await deleteDepositFromFirestore(d.id);
      }
      const associatedLoans = loans.filter(l => l.memberId === id);
      for (const l of associatedLoans) {
        await deleteLoanFromFirestore(l.id);
      }
    } else if (category === 'deposits') {
      setDeposits(prev => prev.filter(d => d.id !== id));
      await deleteDepositFromFirestore(id);
    } else if (category === 'loans') {
      setLoans(prev => prev.filter(l => l.id !== id));
      await deleteLoanFromFirestore(id);
    } else if (category === 'transactions') {
      setIncomes(prev => prev.filter(i => i.id !== id));
      await deleteIncomeFromFirestore(id);
      setExpenses(prev => prev.filter(e => e.id !== id));
      await deleteExpenseFromFirestore(id);
      if (id.startsWith('inc-bank-')) {
        const linkedBankId = id.replace(/^inc-/, '');
        const linkedBank = bankTransactions.find(b => b.id === linkedBankId && b.type === 'profit');
        if (linkedBank) {
          setBankTransactions(prev => prev.filter(b => b.id !== linkedBankId));
          await deleteBankTransactionFromFirestore(linkedBankId);
        }
      }
    } else if (category === 'bank') {
      setBankTransactions(prev => prev.filter(b => b.id !== id));
      await deleteBankTransactionFromFirestore(id);
      const linkedIncomeId = `inc-${id}`;
      if (incomes.some(i => i.id === linkedIncomeId)) {
        setIncomes(prev => prev.filter(i => i.id !== linkedIncomeId));
        await deleteIncomeFromFirestore(linkedIncomeId);
      }
    }
    
    setSettingsFeedback({
      type: 'success',
      text: language === 'en' ? 'Item deleted successfully!' : 'তথ্যটি সফলভাবে মুছে ফেলা হয়েছে!'
    });
    setTimeout(() => setSettingsFeedback(null), 3000);
  };

  const handleSaveSettingsItem = async (category: 'members' | 'deposits' | 'loans' | 'transactions' | 'bank', id: string, updatedData: any) => {
    if (category === 'members') {
      setMembers(prev => prev.map(m => m.id === id ? { ...m, ...updatedData } : m));
      const found = members.find(m => m.id === id);
      if (found) {
        await createOrUpdateMemberInFirestore({ ...found, ...updatedData });
      }
    } else if (category === 'deposits') {
      setDeposits(prev => prev.map(d => d.id === id ? { ...d, ...updatedData } : d));
      const found = deposits.find(d => d.id === id);
      if (found) {
        await saveDepositToFirestore({ ...found, ...updatedData });
      }
    } else if (category === 'loans') {
      setLoans(prev => prev.map(l => l.id === id ? { ...l, ...updatedData } : l));
      const found = loans.find(l => l.id === id);
      if (found) {
        await saveLoanToFirestore({ ...found, ...updatedData });
      }
    } else if (category === 'transactions') {
      const { txType: _ignoreTxType, ...cleanTxData } = updatedData || {};
      let foundInc = incomes.find(i => i.id === id);
      let foundExp = expenses.find(e => e.id === id);
      
      setIncomes(prev => {
        const index = prev.findIndex(item => item.id === id);
        if (index !== -1) {
          return prev.map(item => item.id === id ? { ...item, ...cleanTxData } : item);
        }
        return prev;
      });
      if (foundInc) {
        await saveIncomeToFirestore({ ...foundInc, ...cleanTxData });
        if (id.startsWith('inc-bank-')) {
          const linkedBankId = id.replace(/^inc-/, '');
          const linkedBank = bankTransactions.find(b => b.id === linkedBankId && b.type === 'profit');
          if (linkedBank) {
            const bankUpdates: Partial<BankTransaction> = {};
            if (cleanTxData.amount !== undefined) bankUpdates.amount = cleanTxData.amount;
            if (cleanTxData.date !== undefined) bankUpdates.date = cleanTxData.date;
            if (cleanTxData.period !== undefined) bankUpdates.period = cleanTxData.period;
            if (cleanTxData.note !== undefined) bankUpdates.note = String(cleanTxData.note).slice(0, 500);
            const updatedBank = { ...linkedBank, ...bankUpdates };
            setBankTransactions(prev => prev.map(b => b.id === linkedBankId ? updatedBank : b));
            await saveBankTransactionToFirestore(updatedBank);
          }
        }
      }

      setExpenses(prev => {
        const index = prev.findIndex(item => item.id === id);
        if (index !== -1) {
          return prev.map(item => item.id === id ? { ...item, ...cleanTxData } : item);
        }
        return prev;
      });
      if (foundExp) {
        await saveExpenseToFirestore({ ...foundExp, ...cleanTxData });
      }
    } else if (category === 'bank') {
      setBankTransactions(prev => prev.map(b => b.id === id ? { ...b, ...updatedData } : b));
      const found = bankTransactions.find(b => b.id === id);
      if (found) {
        const mergedBank = { ...found, ...updatedData };
        await saveBankTransactionToFirestore(mergedBank);
        const linkedIncomeId = `inc-${id}`;
        if (mergedBank.type === 'profit') {
          const existingInc = incomes.find(i => i.id === linkedIncomeId);
          const incomeNote = mergedBank.note
            ? `${mergedBank.bankName} — ${mergedBank.note}`
            : `${mergedBank.bankName} (ব্যাংক প্রদত্ত লভ্যাংশ)`;
          const syncedIncome: IncomeTransaction = {
            id: linkedIncomeId,
            category: existingInc?.category || 'ব্যাংক লভ্যাংশ প্রাপ্তি',
            amount: mergedBank.amount,
            date: mergedBank.date,
            period: mergedBank.period,
            note: incomeNote.slice(0, 500)
          };
          setIncomes(prev =>
            prev.some(i => i.id === linkedIncomeId)
              ? prev.map(i => i.id === linkedIncomeId ? syncedIncome : i)
              : [...prev, syncedIncome]
          );
          await saveIncomeToFirestore(syncedIncome);
        } else if (incomes.some(i => i.id === linkedIncomeId)) {
          setIncomes(prev => prev.filter(i => i.id !== linkedIncomeId));
          await deleteIncomeFromFirestore(linkedIncomeId);
        }
      }
    }

    setEditingItem(null);
    setSettingsFeedback({
      type: 'success',
      text: language === 'en' ? 'Item updated successfully!' : 'তথ্যটি সফলভাবে সংশোধন করা হয়েছে!'
    });
    setTimeout(() => setSettingsFeedback(null), 3000);
  };

  const handleUpdateLanguage = (lang: 'bn' | 'en') => {
    localStorage.setItem('sh_language', lang);
    setLanguage(lang);
  };

  const selectedMemberToEdit = selectedMemberForPassEdit ? members.find(item => item.id === selectedMemberForPassEdit) : null;
  const loggedInMember = loggedInMemberId ? members.find(item => item.id === loggedInMemberId) : null;

  const startEditing = (category: any, item: any) => {
    setEditingItem({ category, id: item.id, data: { ...item } });
  };

  const getFilteredItems = () => {
    const searchLow = settingsSearchText.trim().toLowerCase();
    
    if (managedCategory === 'members') {
      return members.filter(m => 
        (m.name || '').toLowerCase().includes(searchLow) ||
        (m.id || '').toLowerCase().includes(searchLow) ||
        (m.mobile && m.mobile.includes(searchLow))
      );
    }
    
    if (managedCategory === 'deposits') {
      return deposits.filter(d => {
        const member = members.find(m => m.id === d.memberId);
        const nameMatch = member ? (member.name || '').toLowerCase().includes(searchLow) : false;
        const codeMatch = member ? (member.id || '').toLowerCase().includes(searchLow) : false;
        const noteMatch = d.note ? d.note.toLowerCase().includes(searchLow) : false;
        return nameMatch || codeMatch || noteMatch || d.amount.toString().includes(searchLow);
      });
    }
    
    if (managedCategory === 'loans') {
      return loans.filter(l => {
        const member = members.find(m => m.id === l.memberId);
        const nameMatch = member 
          ? (member.name || '').toLowerCase().includes(searchLow) 
          : (l.borrowerName || '').toLowerCase().includes(searchLow);
        const noteMatch = l.note ? l.note.toLowerCase().includes(searchLow) : false;
        return nameMatch || noteMatch || l.amount.toString().includes(searchLow);
      });
    }
    
    if (managedCategory === 'transactions') {
      const incs = incomes.map(i => ({ ...i, txType: 'income', category: i.category || (language === 'en' ? 'Income' : 'আয়') }));
      const exps = expenses.map(e => ({ ...e, txType: 'expense', category: e.category || (language === 'en' ? 'Expense' : 'ব্যয়') }));
      const combined = [...incs, ...exps];
      return combined.filter(t => 
        (t.category || '').toLowerCase().includes(searchLow) ||
        (t.note || '').toLowerCase().includes(searchLow) ||
        t.amount.toString().includes(searchLow)
      );
    }
    
    if (managedCategory === 'bank') {
      return bankTransactions.filter(b => 
        (b.bankName || '').toLowerCase().includes(searchLow) ||
        (b.note || '').toLowerCase().includes(searchLow) ||
        b.amount.toString().includes(searchLow)
      );
    }
    
    return [];
  };

  if (!userRole) {
    return (
      <Login 
        members={members}
        onLogin={handleLogin}
        language={language}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F5EE] text-[#0F213E] flex flex-col antialiased overflow-x-hidden">
      
      {/* Primary Top App Bar — Deep Royal Navy (#0F213E) */}
      <header className="sticky top-0 z-40 bg-[#0F213E] text-white shadow-md border-b border-[#1E355A] py-3 px-4 md:px-6">
        <div className="max-w-[1280px] mx-auto flex items-center justify-between gap-4">
          
          <div className="flex items-center gap-3 min-w-0">
            {/* Menu Drawer Trigger (Desktop & Mobile) */}
            <button 
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-white text-xs font-bold transition cursor-pointer shrink-0 whitespace-nowrap ${
                activeTab === 'settings'
                  ? 'bg-[#C6933A]/20 border-[#C6933A]'
                  : 'bg-[#162C4E] hover:bg-[#1E3963] border-[#2B4670]'
              }`}
              aria-label={language === 'en' ? "Open Menu" : "মেনু খুলুন"}
            >
              {isMobileMenuOpen ? <X className="h-4 w-4 text-[#D8A24A]" /> : <Menu className="h-4 w-4 text-[#D8A24A]" />}
              <span>{language === 'en' ? 'Menu' : 'মেনু'}</span>
            </button>

            {/* Quick Back & Home Exit Icons in Sticky Header (Desktop / Tablet) */}
            {activeTab !== 'dashboard' && (
              <div className="hidden sm:flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={handleExitToPreviousTab}
                  className="w-8 h-8 rounded-lg bg-[#162C4E] hover:bg-[#1E3963] border border-[#2B4670] text-slate-100 flex items-center justify-center transition cursor-pointer"
                  title={language === 'en' ? 'Back' : 'পিছনে / বের হন'}
                  aria-label={language === 'en' ? 'Back' : 'পিছনে / বের হন'}
                >
                  <ArrowLeft className="h-3.5 w-3.5 text-[#D8A24A]" />
                </button>
                <button
                  type="button"
                  onClick={handleExitToHome}
                  className="w-8 h-8 rounded-lg bg-[#162C4E] hover:bg-[#C6933A] border border-[#2B4670] hover:border-[#C6933A] text-slate-100 hover:text-[#0F213E] flex items-center justify-center transition cursor-pointer"
                  title={language === 'en' ? 'Home' : 'হোম ড্যাশবোর্ড'}
                  aria-label={language === 'en' ? 'Home' : 'হোম ড্যাশবোর্ড'}
                >
                  <Home className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            
            {/* Logo Brand Title */}
            <button 
              type="button"
              onClick={() => {
                setActiveTab('dashboard');
                setIsMobileMenuOpen(false);
              }}
              className="flex items-center gap-2.5 hover:opacity-90 active:scale-[0.99] transition-all text-left border-none bg-transparent cursor-pointer p-0 select-none min-w-0"
              title={language === 'en' ? "Back to Dashboard" : "ড্যাশবোর্ডে ফিরে যান"}
            >
              <img 
                src={logoUrl} 
                alt="Association Logo" 
                className="w-9 h-9 rounded-lg object-cover shrink-0 shadow-sm bg-white p-0.5 border border-[#C6933A]/60"
                referrerPolicy="no-referrer"
              />
              <div className="min-w-0">
                <h1 className="text-xs sm:text-sm md:text-base font-extrabold tracking-tight text-white truncate">
                  {language === 'en' ? 'Shamsul Huda Smriti Sangsad (R:)' : 'অ:ছৈ: শামশুল হুদা(রা:) স্মৃতি সংসদ'}
                </h1>
                <p className="text-[10px] text-[#D8A24A] font-semibold hidden sm:block leading-none mt-0.5 truncate">
                  {language === 'en' ? 'Digital Samity Accounts Portal' : 'ডিজিটাল সমিতি হিসাব পোর্টাল'}
                </p>
              </div>
            </button>
          </div>

          {/* Right Header Corner: Hand Cash Pill + Gold Quick Post + Logout Button */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            
            {/* Hand Cash Pill */}
            <div className="hidden md:flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#162C4E] border border-[#2B4670] text-xs font-semibold text-slate-200 whitespace-nowrap tabular-nums">
              <span className="text-slate-300">{language === 'en' ? 'Hand Cash:' : 'হাতে নগদ:'}</span>
              <span className="font-bold text-white font-mono">{formatBengaliCurrency(currentSummary.endingCash)}</span>
            </div>

            {/* Primary Gold CTA: Quick Posting (Admin only) */}
            {userRole === 'admin' && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('dashboard');
                  setIsMobileMenuOpen(false);
                  setQuickPostSignal(s => s + 1);
                }}
                className="hidden sm:flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#C6933A] hover:bg-[#B3812D] text-[#0F213E] font-extrabold text-xs shadow-sm transition cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5 stroke-[2.75]" />
                <span>{language === 'en' ? 'Quick Post' : 'দ্রুত পোস্টিং'}</span>
              </button>
            )}

            {/* Logout Button */}
            <button
              type="button"
              onClick={handleLogout}
              className="px-3 py-1.5 rounded-lg bg-[#162C4E] hover:bg-red-950/60 border border-[#2B4670] text-slate-100 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition select-none whitespace-nowrap shrink-0"
              title={language === 'en' ? 'Logout' : 'লগআউট'}
            >
              <LogOut className="h-3.5 w-3.5 text-[#D8A24A]" />
              <span className="hidden sm:inline">{language === 'en' ? 'Logout' : 'লগ আউট'}</span>
            </button>

          </div>
        </div>
      </header>

      {/* Main Content Wrapper (Centered Full-Width Canvas matching Reference Screenshot 1) */}
      <div className="max-w-[1280px] mx-auto w-full flex-1 flex flex-col p-4 md:p-6">

        {/* Dark Navy Slide-Out Navigation Drawer (Desktop & Mobile matching Reference Screenshot 2) */}
        {isMobileMenuOpen && (
          <div 
            onClick={() => setIsMobileMenuOpen(false)}
            className="fixed inset-0 z-50 bg-[#091428]/60 backdrop-blur-[2px] flex"
          >
            <div 
              onClick={(e) => e.stopPropagation()}
              className="w-72 sm:w-80 bg-[#0F213E] text-white h-full flex flex-col justify-between shadow-2xl border-r border-[#243D66]"
            >
              {/* Drawer Brand Header */}
              <div className="p-4 border-b border-[#1E355A] flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img 
                    src={logoUrl} 
                    alt="Association Logo" 
                    className="w-10 h-10 rounded-lg object-cover shrink-0 bg-white p-0.5 border border-[#C6933A]/60"
                    referrerPolicy="no-referrer"
                  />
                  <div className="min-w-0">
                    <h2 className="font-bold text-xs text-white leading-snug truncate">
                      {language === 'en' ? 'Shamsul Huda Sangsad' : 'অধ্যক্ষ ছৈয়দ শামশুল হুদা(রাঃ) স্মৃতি সংসদ'}
                    </h2>
                    <p className="text-[10px] text-[#D8A24A] font-medium mt-0.5 truncate">
                      {language === 'en' ? 'Accounts Ledger Portal' : 'ডিজিটাল সমিতি হিসাব পোর্টাল'}
                    </p>
                  </div>
                </div>
                <button 
                  type="button"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="w-8 h-8 rounded-lg bg-[#162C4E] hover:bg-[#1E3963] border border-[#2B4670] text-slate-200 flex items-center justify-center cursor-pointer shrink-0 transition"
                  aria-label="Close Menu"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Scrollable Grouped Menu Body */}
              <div className="flex-1 overflow-y-auto px-3 py-4 space-y-4">
                {/* Top Quick Home Button */}
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('dashboard');
                    setIsMobileMenuOpen(false);
                  }}
                  className={`w-full py-2.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                    activeTab === 'dashboard'
                      ? 'bg-[#C6933A] text-white shadow-sm'
                      : 'bg-[#162C4E] hover:bg-[#1E3963] text-slate-100 border border-[#2B4670]'
                  }`}
                >
                  <Home className="h-4 w-4" />
                  <span>{language === 'en' ? 'Home' : 'হোম'}</span>
                </button>

                {/* Grouped Navigation Sections */}
                {[
                  {
                    group: language === 'en' ? 'Main' : 'প্রধান',
                    ids: ['dashboard'] as const
                  },
                  {
                    group: language === 'en' ? 'Members & Savings' : 'সদস্য ও চাঁদা',
                    ids: ['members'] as const
                  },
                  {
                    group: language === 'en' ? 'Accounts & Bank' : 'হিসাব ও ব্যাংক',
                    ids: ['transactions', 'bank'] as const
                  },
                  {
                    group: language === 'en' ? 'Loans & Distribution' : 'ঋণ ও লেনদেন',
                    ids: ['loans'] as const
                  },
                  {
                    group: language === 'en' ? 'Admin & Reports' : 'প্রশাসন ও রিপোর্ট',
                    ids: userRole === 'admin'
                      ? (['reports', 'data_manager', 'settings'] as const)
                      : (['reports', 'settings'] as const)
                  }
                ].map((section) => (
                  <div key={section.group} className="space-y-1">
                    <span className="text-[10.5px] font-semibold text-[#7A90B2] block px-2.5 pb-0.5">
                      {section.group}
                    </span>
                    {section.ids.map((itemId) => {
                      const item = menuItems.find(m => m.id === itemId);
                      if (!item) return null;
                      const IconComp = item.icon;
                      const isActive = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setActiveTab(item.id);
                            setIsMobileMenuOpen(false);
                          }}
                          className={`w-full text-left py-2.5 px-3 rounded-lg font-semibold text-xs flex items-center gap-3 transition-all cursor-pointer ${
                            isActive 
                              ? 'bg-[#C6933A] text-white font-bold shadow-sm' 
                              : 'text-slate-200 hover:bg-[#183056]'
                          }`}
                        >
                          <IconComp className={`h-4 w-4 shrink-0 ${isActive ? 'text-white' : 'text-[#D8A24A]'}`} />
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                ))}

                {/* Period Filter inside Drawer */}
                <div className="border-t border-[#1E355A] pt-3.5 space-y-2">
                  <div className="flex items-center justify-between px-2">
                    <span className="text-[10.5px] font-semibold text-[#7A90B2]">
                      {language === 'en' ? 'Accounting Period' : 'হিসাবের সময়কাল নির্বাচন'}
                    </span>
                    {userRole === 'admin' && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsMobileMenuOpen(false);
                          openPeriodEditor();
                        }}
                        className="flex items-center gap-1 text-[10px] font-bold text-[#F2C97D] hover:text-white bg-[#162C4E] hover:bg-[#1E3963] px-2 py-0.5 rounded border border-[#C6933A]/40 transition cursor-pointer"
                        title="সময়কালের নাম ও বিবরণ এডিট করুন"
                      >
                        <Edit className="h-3 w-3" />
                        <span>নাম এডিট</span>
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {[
                      { id: 'all', label: periodLabels.allTitle },
                      { id: 'prior', label: periodLabels.priorTitle },
                      { id: 'since_12_march', label: periodLabels.sinceTitle }
                    ].map((p) => {
                      const isSel = selectedPeriod === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setSelectedPeriod(p.id as any);
                            setIsMobileMenuOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2 rounded-lg text-[11px] font-semibold transition-all cursor-pointer border ${
                            isSel 
                              ? 'bg-[#C6933A]/20 border-[#C6933A] text-[#F2C97D] font-bold' 
                              : 'bg-[#132645] border-[#223B63] text-slate-300 hover:bg-[#183056]'
                          }`}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Drawer Sticky Bottom Footer */}
              <div className="p-3.5 border-t border-[#1E355A] bg-[#0B1930] space-y-3 shrink-0">
                <div className="rounded-lg border border-[#263E65] bg-[#132645] px-3 py-2 flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-medium">{language === 'en' ? 'Hand Cash' : 'হাতে নগদ'}</span>
                  <span className="font-bold text-white font-mono tabular-nums">
                    {formatBengaliCurrency(currentSummary.endingCash)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 px-0.5">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">
                      {userRole === 'admin' 
                        ? (language === 'en' ? 'Admin' : 'এডমিন প্যানেল')
                        : (members.find(m => m.id === loggedInMemberId)?.name || 'সদস্য')}
                    </p>
                    <p className="text-[10px] text-[#7A90B2] truncate">
                      {userRole === 'admin' ? 'সুপার অ্যাডমিন' : 'নিবন্ধিত সদস্য'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-8 h-8 rounded-lg bg-[#162C4E] hover:bg-red-950/60 border border-[#2B4670] text-slate-200 flex items-center justify-center cursor-pointer transition shrink-0"
                    title={language === 'en' ? 'Logout' : 'লগআউট'}
                  >
                    <LogOut className="h-4 w-4 text-[#D8A24A]" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        <main className="flex-1 min-w-0 pb-20 lg:pb-4">

          {/* Mobile responsive Quick Information bar */}
          <div className="print-hide md:hidden bg-[#0F213E] py-2 px-3.5 rounded-xl mb-4 text-white text-xs flex items-center justify-between gap-2 shadow-sm border border-[#243D66]">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-semibold text-[#D8A24A] truncate">
                  সময়কাল: {toBanglaNumber(formatPeriodLabel(selectedPeriod, periodLabels, 'short'))}
                </span>
                {userRole === 'admin' && (
                  <button
                    type="button"
                    onClick={openPeriodEditor}
                    className="p-1 rounded bg-[#162C4E] hover:bg-[#1E3963] border border-[#C6933A]/40 text-[#F2C97D] shrink-0 cursor-pointer"
                    title="সময়কাল নাম এডিট করুন"
                  >
                    <Edit className="h-3 w-3" />
                  </button>
                )}
              </div>
              <span className="font-bold font-mono text-[11px] text-white tabular-nums block mt-0.5">
                হাতে নগদ: {formatBengaliCurrency(currentSummary.endingCash)}
              </span>
            </div>
            {userRole === 'admin' && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('dashboard');
                  setIsMobileMenuOpen(false);
                  setQuickPostSignal(s => s + 1);
                }}
                className="flex items-center gap-1 min-h-[36px] px-3 py-1.5 rounded-lg bg-[#C6933A] hover:bg-[#B3812D] text-[#0F213E] font-extrabold text-[11px] shrink-0 cursor-pointer shadow-xs"
              >
                <Plus className="h-3.5 w-3.5 stroke-[2.75]" />
                <span>{language === 'en' ? 'Post' : 'পোস্টিং'}</span>
              </button>
            )}
          </div>
          {/* Compact Sub-Menu Exit Strip (Small Back & Home Icon Buttons on Every Menu) */}
          {activeTab !== 'dashboard' && (
            <div className="print-hide mb-3.5 flex items-center justify-between gap-2 bg-white border border-[#E2E7F0] rounded-xl px-2.5 py-1.5 shadow-2xs">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleExitToPreviousTab}
                  className="h-7 px-2.5 rounded-lg bg-[#F7F5EE] hover:bg-[#EFECE1] border border-[#CBD5E1] text-[#0F213E] text-[11px] font-bold flex items-center gap-1 transition cursor-pointer active:scale-95"
                  title={language === 'en' ? 'Back' : 'বের হন / পিছনে যান'}
                >
                  <ArrowLeft className="h-3.5 w-3.5 text-[#C6933A]" />
                  <span>{language === 'en' ? 'Back' : 'ফিরুন'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleExitToHome}
                  className="h-7 px-2.5 rounded-lg bg-[#0F213E] hover:bg-[#183259] text-white text-[11px] font-bold flex items-center gap-1 transition cursor-pointer active:scale-95"
                  title={language === 'en' ? 'Home' : 'হোমে যান'}
                >
                  <Home className="h-3.5 w-3.5 text-[#D8A24A]" />
                  <span>{language === 'en' ? 'Home' : 'হোম'}</span>
                </button>
              </div>
              <span className="text-[11px] font-extrabold text-[#0F213E] truncate px-1">
                {menuItems.find((m) => m.id === activeTab)?.label || ''}
              </span>
            </div>
          )}

          {/* Dynamic Tab switching */}
          {activeTab === 'dashboard' && (
            <Dashboard 
              summary={currentSummary}
              members={members}
              deposits={deposits}
              loans={loans}
              incomes={incomes}
              expenses={expenses}
              bankTransactions={bankTransactions}
              selectedPeriod={selectedPeriod}
              periodLabels={periodLabels}
              onOpenEditPeriods={userRole === 'admin' ? openPeriodEditor : undefined}
              onPeriodChange={setSelectedPeriod}
              onNavigateTab={setActiveTab}
              onNavigateToReports={handleNavigateToReports}
              onAddDeposit={handleAddDeposit}
              onAddLoan={handleAddLoan}
              onAddIncome={handleAddIncome}
              onAddExpense={handleAddExpense}
              onAddBankTransaction={handleAddBankTransaction}
              quickPostSignal={quickPostSignal}
            />
          )}

          {activeTab === 'members' && (
            <Members 
              members={members}
              deposits={deposits}
              loans={loans}
              incomes={incomes}
              expenses={expenses}
              onAddMember={handleAddMember}
              onUpdateMember={handleUpdateMember}
              onAddDeposit={handleAddDeposit}
              onAddLoan={handleAddLoan}
              onDeleteMember={handleDeleteMemberDirectly}
              onBatchImport={handleBatchImport}
              onUpdateDeposit={handleUpdateDeposit}
              onDeleteDeposit={handleDeleteDeposit}
              selectedPeriod={selectedPeriod}
              periodLabels={periodLabels}
              setActiveTab={setActiveTab} // also pass setActiveTab in case we need navigation
              userRole={userRole}
            />
          )}

          {activeTab === 'loans' && (
            <Loans 
              members={members}
              loans={loans}
              onAddLoan={handleAddLoan}
              onUpdateLoan={handleUpdateLoan}
              onDeleteLoan={handleDeleteLoan}
              selectedPeriod={selectedPeriod}
              periodLabels={periodLabels}
              userRole={userRole}
            />
          )}

          {activeTab === 'transactions' && (
            <Transactions 
              incomes={incomes}
              expenses={expenses}
              onAddIncome={handleAddIncome}
              onAddExpense={handleAddExpense}
              onAddBankTransaction={handleAddBankTransaction}
              onUpdateIncome={handleUpdateIncome}
              onDeleteIncome={handleDeleteIncome}
              onUpdateExpense={handleUpdateExpense}
              onDeleteExpense={handleDeleteExpense}
              selectedPeriod={selectedPeriod}
              periodLabels={periodLabels}
              userRole={userRole}
            />
          )}

          {activeTab === 'bank' && (
            <Bank 
              bankTransactions={bankTransactions}
              incomes={incomes}
              onAddBankTransaction={handleAddBankTransaction}
              selectedPeriod={selectedPeriod}
              periodLabels={periodLabels}
              userRole={userRole}
            />
          )}

          {activeTab === 'reports' && (
            <Reports 
              members={members}
              deposits={deposits}
              loans={loans}
              incomes={incomes}
              expenses={expenses}
              bankTransactions={bankTransactions}
              defaultTab={reportsCategoryTab}
              periodLabels={periodLabels}
            />
          )}

          {activeTab === 'data_manager' && (
            <DataManager
              members={members}
              deposits={deposits}
              loans={loans}
              incomes={incomes}
              expenses={expenses}
              bankTransactions={bankTransactions}
              selectedPeriod={selectedPeriod}
              periodLabels={periodLabels}
              userRole={userRole}
              language={language}
              onAddMember={handleAddMember}
              onUpdateMember={handleUpdateMember}
              onDeleteMember={handleDeleteMemberDirectly}
              onAddDeposit={handleAddDeposit}
              onUpdateDeposit={handleUpdateDeposit}
              onDeleteDeposit={handleDeleteDeposit}
              onAddLoan={handleAddLoan}
              onUpdateLoan={handleUpdateLoan}
              onDeleteLoan={handleDeleteLoan}
              onAddIncome={handleAddIncome}
              onUpdateIncome={handleUpdateIncome}
              onDeleteIncome={handleDeleteIncome}
              onAddExpense={handleAddExpense}
              onUpdateExpense={handleUpdateExpense}
              onDeleteExpense={handleDeleteExpense}
              onAddBankTransaction={handleAddBankTransaction}
              onUpdateBankTransaction={handleUpdateBankTransaction}
              onDeleteBankTransaction={handleDeleteBankTransaction}
              onOpenBackupSettings={() => setActiveTab('settings')}
            />
          )}

          {activeTab === 'settings' && userRole !== 'admin' ? (
              <div className="space-y-6 animate-in fade-in duration-300 max-w-2xl mx-auto">
                {/* Settings Header Title */}
                <div className="bg-white rounded-3xl p-6 shadow-sm border border-natural-green/10">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <h2 className="text-sm md:text-md lg:text-lg font-extrabold text-stone-900 flex items-center gap-2">
                        <Settings className="h-6 w-6 text-natural-gold" />
                        <span>{language === 'en' ? 'System Settings' : 'অ্যাপ সেটিংস ও ভাষা নির্ধারণ ⚙️'}</span>
                      </h2>
                      <p className="text-[11px] text-stone-500 font-medium leading-relaxed mt-1">
                        {language === 'en' ? 'Configure app language preference.' : 'এখানে আপনার পছন্দ অনুযায়ী বাটন ও লেখার ভাষা পরিবর্তন করতে পারেন।'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Language Selector Box */}
                <div className="bg-white rounded-3xl p-6 shadow-sm border border-[#E2E7F0] space-y-4 text-xs font-semibold">
                  <h3 className="font-extrabold text-xs flex items-center gap-2 pb-2.5 border-b border-stone-100 text-[#0F213E]">
                    <Languages className="h-4.5 w-4.5 text-[#C6933A] shrink-0" />
                    <span>{language === 'en' ? 'Language Setting' : 'ভাষা নির্ধারণ (Language)'}</span>
                  </h3>
                  <p className="text-[10.5px] text-stone-500 font-medium leading-relaxed font-sans">
                    {language === 'en' 
                      ? 'Switch between Bengali and English. Currency representations and system figures will update automatically.' 
                      : 'বাংলা বা ইংরেজি ভাষা বাছাই করুন। আপনার পছন্দ অনুযায়ী হিসাবের সকল টাকার অঙ্ক এবং সংখ্যা স্বয়ংক্রিয়ভাবে পরিবর্তিত হয়ে যাবে।'}
                  </p>
                  <div className="grid grid-cols-2 gap-3 pt-1 font-bold font-sans">
                    <button
                      type="button"
                      onClick={() => handleUpdateLanguage('bn')}
                      className={`py-3 px-4 rounded-xl border text-[11px] transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                        language === 'bn' 
                          ? 'bg-[#0F213E] text-white border-[#0F213E] shadow' 
                          : 'bg-white text-[#0F213E] border-stone-200 hover:bg-stone-50'
                      }`}
                    >
                      🇧🇩 <span>বাংলা</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUpdateLanguage('en')}
                      className={`py-3 px-4 rounded-xl border text-[11px] transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                        language === 'en' 
                          ? 'bg-[#0F213E] text-white border-[#0F213E] shadow' 
                          : 'bg-white text-[#0F213E] border-stone-200 hover:bg-stone-50'
                      }`}
                    >
                      🇺🇸 <span>English</span>
                    </button>
                  </div>
                </div>

                {/* System Version info */}
                <div className="text-center py-4 bg-white/60 border border-stone-200/60 rounded-3xl p-5 text-[11px] text-stone-500 font-bold max-w-md mx-auto space-y-1.5 shadow-xs leading-normal">
                  <p className="text-[#0F213E] font-black">
                    {language === 'en' ? 'Smriti Sangsad Management System' : 'স্মৃতি সংসদ ম্যানেজমেন্ট সিস্টেম'}
                  </p>
                  <p className="text-[10px] text-stone-400 font-medium font-mono">v1.2.0 (Stable Build)</p>
                </div>
              </div>
          ) : activeTab === 'settings' && (
              <div className="space-y-6 animate-in fade-in duration-300">
                
                {/* Settings Header Title */}
                <div className="bg-white rounded-3xl p-6 shadow-sm border border-[#E2E7F0]">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <h2 className="text-sm md:text-md lg:text-lg font-extrabold text-stone-900 flex items-center gap-2">
                        <Settings className="h-6 w-6 text-[#C6933A]" />
                        <span>{language === 'en' ? 'System Settings & Data Control' : 'অ্যাপ সেটিংস ও নিয়ন্ত্রণ প্যানেল ⚙️'}</span>
                      </h2>
                      <p className="text-[11px] text-stone-500 font-medium leading-relaxed">
                        {language === 'en' 
                          ? 'Configure dynamic app language, search app database registers, modify or delete individual entries and perform secure resets.' 
                          : 'ভাষা পরিবর্তন, তথ্য ও খতিয়ান সংশোধন এবং নিরাপত্তা পাসওয়ার্ডের মাধ্যমে মাস্টার রিসেট অপশন।'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] bg-emerald-50 text-emerald-800 font-bold border border-emerald-200/50 py-1.5 px-3 rounded-full flex items-center gap-1 shrink-0">
                        <Database className="h-3.5 w-3.5 shrink-0" />
                        <span>{language === 'en' ? `${members.length} Active Accounts` : `${toBanglaNumber(members.length)} জন সদস্য`}</span>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Setting sub-sections grid */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                  {/* Left Column: Language Settings and Password-Protected All Reset */}
                  <div className="lg:col-span-1 space-y-6">

                    {/* Security & Credentials Manager (Admin & User Password Edit) */}
                    <div className="bg-white rounded-3xl p-5 shadow-sm border border-[#E2E7F0] space-y-4">
                      <h3 className="font-extrabold text-xs flex items-center gap-2 pb-2.5 border-b border-stone-100 text-[#0F213E]">
                        <ShieldCheck className="h-4.5 w-4.5 text-[#C6933A] shrink-0" />
                        <span>{language === 'en' ? 'Manage Credentials & Passwords' : '🛡️ লগইন আইডি ও পাসওয়ার্ড পরিবর্তন'}</span>
                      </h3>
                      
                      {/* Section 1: Admin username & password edit (ONLY visible if logged in as admin) */}
                      {userRole === 'admin' ? (
                        <div className="space-y-3 bg-stone-50 p-3.5 rounded-2xl border border-stone-200">
                          <span className="text-[11px] font-black text-stone-900 flex items-center gap-1">
                            <span>🔑 এডমিন আইডি ও পাসওয়ার্ড</span>
                          </span>
                          
                          <div className="space-y-2.5 text-xs">
                            <div>
                              <label className="block text-stone-600 font-bold mb-1">এডমিন আইডি:</label>
                              <input
                                type="text"
                                value={adminUsername}
                                onChange={(e) => setAdminUsername(e.target.value)}
                                className="w-full text-xs p-2 rounded-lg border border-stone-300 font-bold bg-white text-stone-900 focus:ring-1 focus:ring-[#C6933A] outline-none"
                              />
                            </div>
                            <div>
                              <label className="block text-stone-600 font-bold mb-1">নতুন এডমিন পাসওয়ার্ড:</label>
                              <input
                                type="text"
                                value={adminPassword}
                                onChange={(e) => setAdminPassword(e.target.value)}
                                className="w-full text-xs p-2 rounded-lg border border-stone-300 font-bold bg-white text-stone-900 focus:ring-1 focus:ring-[#C6933A] outline-none"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                if (!adminUsername.trim() || !adminPassword.trim()) {
                                  setSettingsFeedback({
                                    type: 'error',
                                    text: 'ইউজারনেম বা পাসওয়ার্ড খালি রাখা যাবে না!'
                                  });
                                  setTimeout(() => setSettingsFeedback(null), 3500);
                                  return;
                                }
                                localStorage.setItem('sh_admin_username', adminUsername.trim());
                                localStorage.setItem('sh_admin_password', adminPassword.trim());
                                setSettingsFeedback({
                                  type: 'success',
                                  text: language === 'en' ? 'Admin credentials updated successfully!' : 'এডমিন ইউজার আইডি ও পাসওয়ার্ড সফলভাবে আপডেট করা হয়েছে!'
                                });
                                setTimeout(() => setSettingsFeedback(null), 3000);
                              }}
                              className="w-full py-2.5 bg-[#0F213E] hover:bg-[#162C4E] text-white text-[11px] font-bold rounded-xl active:scale-95 transition cursor-pointer"
                            >
                              এডমিন পাসওয়ার্ড পরিবর্তন নিশ্চিত করুন 💾
                            </button>
                          </div>
                        </div>
                      ) : null}

                      {/* Section 2: Member Password change */}
                      <div className="space-y-3 bg-amber-400/5 p-3.5 rounded-2xl border border-amber-400/25">
                        <span className="text-[11px] font-black text-amber-900 flex items-center gap-1">
                          <span>👤 সদস্য লগইন অ্যাক্সেস প্যানেল</span>
                        </span>

                        {userRole === 'admin' ? (
                          // Admin mode: can select any member and change their password/mobile
                          <div className="space-y-3 text-xs">
                            <div>
                              <label className="block text-stone-600 font-bold mb-1">সদস্য নির্বাচন করুন:</label>
                              <select
                                value={selectedMemberForPassEdit}
                                onChange={(e) => {
                                  setSelectedMemberForPassEdit(e.target.value);
                                  const m = members.find(item => item.id === e.target.value);
                                  if (m) {
                                    setEditedMemberPass(m.password || '');
                                    setEditedMemberUsername(m.mobile || '');
                                  } else {
                                    setEditedMemberPass('');
                                    setEditedMemberUsername('');
                                  }
                                }}
                                className="w-full p-2 rounded-lg border border-stone-300 bg-white font-bold text-stone-900 text-xs"
                              >
                                <option value="">-- সদস্য সিলেক্ট করুন --</option>
                                {members.map((m) => (
                                  <option key={m.id} value={m.id}>
                                    ID {m.id} - {m.name} ({m.mobile})
                                  </option>
                                ))}
                              </select>
                            </div>

                            {selectedMemberToEdit && (
                              <div className="space-y-2.5 bg-white p-2.5 rounded-xl border border-stone-200">
                                <div>
                                  <div className="text-[10px] text-stone-500 font-bold leading-normal mb-1">
                                    নাম: <span className="text-stone-950 font-black">{selectedMemberToEdit.name}</span> | আইডি: <span className="text-amber-800 font-black">{selectedMemberToEdit.id}</span>
                                  </div>
                                  <label className="block text-stone-600 font-bold mb-1">মোবাইল নাম্বার পরিবর্তন:</label>
                                  <input
                                    type="text"
                                    value={editedMemberUsername}
                                    onChange={(e) => setEditedMemberUsername(e.target.value)}
                                    className="w-full p-2 rounded-lg border border-stone-300 font-bold text-stone-800"
                                  />
                                </div>
                                <div>
                                  <label className="block text-stone-600 font-bold mb-1">গোপন পাসওয়ার্ড পরিবর্তন:</label>
                                  <input
                                    type="text"
                                    placeholder="উদাঃ 1234 বা যেকোনো পাসওয়ার্ড"
                                    value={editedMemberPass}
                                    onChange={(e) => setEditedMemberPass(e.target.value)}
                                    className="w-full p-2 rounded-lg border border-stone-300 font-bold bg-white text-stone-900"
                                  />
                                  <p className="text-[9px] text-stone-500 leading-tight mt-1 font-semibold">
                                    (ফাঁকা রাখলে মোবাইলের শেষ ৪ সংখ্যা বা ১২৩৪ ডিফল্ট থাকবে)
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const updated = { 
                                      ...selectedMemberToEdit, 
                                      mobile: editedMemberUsername.trim(), 
                                      password: editedMemberPass.trim() 
                                    };
                                    setMembers(prev => prev.map(item => item.id === selectedMemberToEdit.id ? updated : item));
                                    await createOrUpdateMemberInFirestore(updated);
                                    setSettingsFeedback({
                                      type: 'success',
                                      text: `সদস্য "${selectedMemberToEdit.name}" এর লগইন তথ্য সফলভাবে লাইভ আপডেট হয়েছে!`
                                    });
                                    setSelectedMemberForPassEdit('');
                                    setEditedMemberPass('');
                                    setEditedMemberUsername('');
                                    setTimeout(() => setSettingsFeedback(null), 3500);
                                  }}
                                  className="w-full py-2 bg-[#C6933A] hover:bg-[#B3812D] text-[#0F213E] text-[11px] font-black rounded-lg active:scale-95 transition cursor-pointer"
                                >
                                  সদস্য লগইন তথ্য পরিবর্তন করুন 💾
                                </button>
                              </div>
                            )}
                          </div>
                        ) : (
                          // Member mode: can change their own password
                          loggedInMember ? (
                            <div className="space-y-2.5 text-xs">
                              <div className="text-[10px] text-stone-500 font-bold leading-normal">
                                আপনার নাম: <span className="text-stone-900 font-black">{loggedInMember.name}</span> | ডিজিটাল আইডি: <span className="text-emerald-700 font-extrabold bg-emerald-50 px-1.5 py-0.5 rounded font-mono">{getDigitalIdForMember(loggedInMember)}</span> | সদস্য আইডি: <span className="text-amber-800 font-black font-sans">{toBanglaNumber(loggedInMember.id)}</span>
                              </div>
                              <div>
                                <label className="block text-stone-600 font-bold mb-1">আপনার নতুন গোপন পাসওয়ার্ড সেট করুন:</label>
                                <input
                                  type="text"
                                  placeholder="নতুন গোপন পাসওয়ার্ড দিন"
                                  value={editedMemberPass}
                                  onChange={(e) => setEditedMemberPass(e.target.value)}
                                  className="w-full p-2 rounded-lg border border-stone-300 font-bold bg-white text-stone-900"
                                />
                              </div>
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!editedMemberPass.trim()) {
                                    setSettingsFeedback({
                                      type: 'error',
                                      text: 'অনুগ্রহ করে একটি পাসওয়ার্ড প্রবেশ করান!'
                                    });
                                    setTimeout(() => setSettingsFeedback(null), 3500);
                                    return;
                                  }
                                  const updated = { ...loggedInMember, password: editedMemberPass.trim() };
                                  setMembers(prev => prev.map(item => item.id === loggedInMember.id ? updated : item));
                                  await createOrUpdateMemberInFirestore(updated);
                                  setSettingsFeedback({
                                    type: 'success',
                                    text: 'আপনার গোপন লগইন পাসওয়ার্ড সফলভাবে পরিবর্তন করা হয়েছে!'
                                  });
                                  setEditedMemberPass('');
                                  setTimeout(() => setSettingsFeedback(null), 3000);
                                }}
                                className="w-full py-2 bg-[#0F213E] hover:bg-[#162C4E] text-white text-[11px] font-bold rounded-lg active:scale-95 transition cursor-pointer"
                              >
                                পাসওয়ার্ড পরিবর্তন করুন 💾
                              </button>
                            </div>
                          ) : (
                            <p className="text-[10px] text-stone-500">আপনাদের সদস্য বিবরণ লোড করা যায়নি।</p>
                          )
                        )}
                      </div>
                    </div>
                    
                    {/* Custom Period Names Box */}
                    <div className="bg-white rounded-3xl p-5 shadow-sm border border-[#E2E7F0] space-y-3.5">
                      <div className="flex items-center justify-between pb-2.5 border-b border-stone-100">
                        <h3 className="font-extrabold text-[#0F213E] text-xs flex items-center gap-2">
                          <Calendar className="h-4.5 w-4.5 text-[#C6933A] shrink-0" />
                          <span>সময়কাল নাম ও বিবরণ (১২ মার্চ আগে / পরে)</span>
                        </h3>
                        <button
                          type="button"
                          onClick={openPeriodEditor}
                          className="py-1.5 px-3 rounded-lg bg-[#0F213E] hover:bg-[#1A3561] text-[#F2C97D] text-[11px] font-bold flex items-center gap-1 cursor-pointer transition"
                        >
                          <Edit className="h-3.5 w-3.5" />
                          <span>নাম এডিট করুন</span>
                        </button>
                      </div>
                      <div className="space-y-2 text-[11px] text-slate-700">
                        <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200">
                          <span className="text-[10px] font-bold text-slate-400 block">১ম সময়কাল (১২ মার্চ আগে):</span>
                          <span className="font-extrabold text-[#0F213E] block">{periodLabels.priorTitle}</span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-[#FDF8EC] border border-[#C6933A]/30">
                          <span className="text-[10px] font-bold text-[#8C6219] block">২য় সময়কাল (১২ মার্চ পরে):</span>
                          <span className="font-extrabold text-[#0F213E] block">{periodLabels.sinceTitle}</span>
                        </div>
                      </div>
                    </div>

                    {/* Language Selector Box */}
                    <div className="bg-white rounded-3xl p-5 shadow-sm border border-natural-green/10 space-y-3.5">
                      <h3 className="font-extrabold text-stone-900 text-xs flex items-center gap-2 pb-2.5 border-b border-stone-100">
                        <Languages className="h-4.5 w-4.5 text-emerald-800 shrink-0" />
                        <span>{language === 'en' ? 'Language Setting' : 'ভাষা নির্ধারণ (Language)'}</span>
                      </h3>
                      <p className="text-[10.5px] text-stone-500 font-medium leading-relaxed">
                        {language === 'en' 
                          ? 'Switch between Bengali and English. Currency representations and system figures will update automatically.' 
                          : 'বাংলা বা ইংরেজি ভাষা বাছাই করুন। আপনার পছন্দ অনুযায়ী হিসাবের সকল টাকার অঙ্ক এবং সংখ্যা স্বয়ংক্রিয়ভাবে পরিবর্তিত হয়ে যাবে।'}
                      </p>
                      <div className="grid grid-cols-2 gap-2 pt-1 font-bold">
                        <button
                          type="button"
                          onClick={() => handleUpdateLanguage('bn')}
                          className={`py-2 px-3 rounded-xl border text-[11px] transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                            language === 'bn' 
                              ? 'bg-natural-green text-white border-natural-green shadow' 
                              : 'bg-white text-natural-green border-stone-200 hover:bg-stone-50'
                          }`}
                        >
                          🇧🇩 <span>বাংলা</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUpdateLanguage('en')}
                          className={`py-2 px-3 rounded-xl border text-[11px] transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                            language === 'en' 
                              ? 'bg-natural-green text-white border-natural-green shadow' 
                              : 'bg-white text-natural-green border-stone-200 hover:bg-stone-50'
                          }`}
                        >
                          🇺🇸 <span>English</span>
                        </button>
                      </div>
                    </div>

                     {/* Database Backup & Sync Panel */}
                    <div className="bg-white rounded-3xl p-5 shadow-sm border border-amber-500/10 space-y-4">
                      <h3 className="font-extrabold text-stone-900 text-xs flex items-center gap-2 pb-2.5 border-b border-stone-100 text-amber-800">
                        <Database className="h-4.5 w-4.5 text-amber-600 shrink-0" />
                        <span>{language === 'en' ? 'Data Backup & Sync' : 'ডাটা সিনক্রোনাইজ ও ব্যাকআপ (মোবাইল ও পিসি) 📲'}</span>
                      </h3>
                      <p className="text-[10.5px] text-stone-600 leading-relaxed font-semibold">
                        {language === 'en'
                          ? 'Since your data is offline and stored securely in your browser memory, use either method below to copy your data from PC Chrome to your Mobile Chrome / Safari Safari / App!'
                          : 'আপনার পোস্টিং করা সমস্ত হিসাব আপনার অফলাইন ব্রাউজারে সুরক্ষিত থাকে। কম্পিউটার পিসি (PC) থেকে আপনার মোবাইলে বা এই অ্যাপে ডাটা স্থানান্তর করতে নিচের যেকোনো সহজ পদ্ধতিটি ব্যবহার করুন:'}
                      </p>

                      {/* Method A: Text Code copy-paste (EASIEST & GUARANTEED on iOS/Android Safari & Chrome!) */}
                      <div className="bg-amber-400/5 p-3.5 rounded-2xl border border-amber-400/25 space-y-3">
                        <span className="text-[11px] font-black text-amber-900 flex items-center gap-1">
                          <span>🚀 পদ্ধতি ১: কোড দিয়ে ডিরেক্ট সিঙ্ক</span>
                          <span className="bg-amber-400/20 text-amber-800 text-[8px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wide">মোবাইলে শতভাগ কার্যকরী ও নিরাপদ</span>
                        </span>
                        
                        <div className="space-y-2">
                          <div className="space-y-1">
                            <span className="text-[9.5px] text-zinc-500 font-bold block leading-relaxed">১. যে পিসিতে সব পোস্টিং দিয়েছেন, সেখানে এই বোতামে চাপুন:</span>
                            <button
                              type="button"
                              onClick={handleCopyBackupCode}
                              className={`w-full py-2 px-3 text-[10.5px] font-bold rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5 ${
                                copiedCode ? 'bg-emerald-600 text-white' : 'bg-stone-900 hover:bg-stone-800 text-white'
                              }`}
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              <span>{copiedCode ? 'ব্যাকআপ কোড কপি হয়েছে! ✓' : 'তথ্য ডাটা কোড কপি করুন 📋'}</span>
                            </button>
                            <span className="text-[8.5px] text-zinc-400 block leading-tight font-medium mt-0.5">
                              (এটি কপি করে মেসেঞ্জার, হোয়াটসঅ্যাপ বা ইমেইলের মাধ্যমে সরাসরি আপনার মোবাইলে পাঠিয়ে দিন)
                            </span>
                          </div>

                          <div className="space-y-1.5 pt-1.5 border-t border-amber-400/10">
                            <span className="text-[9.5px] text-zinc-500 font-bold block leading-relaxed">২. এবার মোবাইলে এই অ্যাপে এসে নিচের খালি বক্সে কোডটি পেস্ট (Paste) করুন:</span>
                            <textarea
                              rows={2}
                              value={inputTextCode}
                              onChange={(e) => setInputTextCode(e.target.value)}
                              placeholder="Clipboard থেকে কপি করা লম্বা কোডটি এখানে পেস্ট (Paste) করুন..."
                              className="w-full p-2 text-[9.5px] font-mono rounded-xl border border-zinc-300 focus:outline-[#C6933A] bg-stone-50 leading-normal"
                            />
                            <button
                              type="button"
                              onClick={() => handleRestoreFromCode(inputTextCode)}
                              className="w-full py-2 px-3 bg-amber-500 hover:bg-amber-600 text-stone-950 font-black text-[10.5px] rounded-xl transition cursor-pointer flex items-center justify-center gap-1 shadow-sm border border-amber-600 active:scale-95"
                            >
                              <span>মোবাইলে হিসাব লোড করুন 📥</span>
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Separator */}
                      <div className="relative flex py-1 items-center">
                        <div className="flex-grow border-t border-stone-100"></div>
                        <span className="flex-shrink mx-4 text-zinc-300 text-[9px] font-extrabold uppercase tracking-widest">{language === 'en' ? 'OR' : 'অথবা'}</span>
                        <div className="flex-grow border-t border-stone-100"></div>
                      </div>

                      {/* Method B: File Download / Upload */}
                      <div className="border border-stone-100 p-3.5 rounded-2xl space-y-3">
                        <span className="text-[11px] font-extrabold text-stone-800 flex items-center gap-1">
                          <span>📂 পদ্ধতি ২: ব্যাকআপ ফাইল (.json)</span>
                        </span>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {/* 1. Backup button (PC or current device download) */}
                          <div className="space-y-1">
                            <span className="text-[9.5px] text-zinc-500 font-bold block">১. পিসি থেকে ফাইল নামান:</span>
                            <button
                              type="button"
                              onClick={handleBackupData}
                              className="w-full py-2.5 px-3 bg-[#0F213E] hover:bg-[#162C4E] active:scale-95 text-white font-extrabold text-[10.5px] rounded-xl transition duration-150 cursor-pointer flex items-center justify-center gap-1.5 shadow-sm"
                            >
                              <Download className="h-3.5 w-3.5 text-[#D8A24A]" />
                              <span>{language === 'en' ? 'Download Backup File 📥' : 'ব্যাকআপ ফাইল নামান 📥'}</span>
                            </button>
                          </div>

                          {/* 2. Restore button (Mobile or destination device upload) */}
                          <div className="space-y-1">
                            <span className="text-[9.5px] text-zinc-500 font-bold block">২. ফোনে ফাইলটি আপলোড করুন:</span>
                            <label className="w-full py-2.5 px-3 bg-zinc-100 hover:bg-zinc-200 active:scale-95 text-zinc-800 font-extrabold text-[10.5px] rounded-xl transition duration-150 cursor-pointer flex items-center justify-center gap-1.5 shadow-sm border border-zinc-200">
                              <Upload className="h-3.5 w-3.5 text-zinc-600" />
                              <span>{language === 'en' ? 'Select & Load Backup 📤' : 'ফাইল আপলোড করুন 📤'}</span>
                              <input
                                type="file"
                                accept=".json,text/plain"
                                onChange={handleRestoreData}
                                className="hidden"
                              />
                            </label>
                          </div>
                        </div>

                        {backupError && (
                          <p className="text-[10px] text-red-600 bg-red-50 p-2 rounded-lg border border-red-200 mt-1.5 font-bold leading-relaxed">
                            ⚠️ {backupError}
                          </p>
                        )}
                      </div>

                      {/* Informational Guidance text */}
                      <div className="bg-stone-50 p-3 rounded-2xl border border-stone-100 space-y-1 text-[9px] text-stone-500 font-semibold leading-relaxed">
                        <span className="font-bold text-stone-800 uppercase text-[9.5px] block">💡 কিভাবে সহজে ওয়ান-ক্লিকে সিঙ্ক করবেন?</span>
                        <p>১. পিসিতে এই অ্যাপটি ওপেন করে <strong className="text-stone-700">"সেটিংস"</strong>-এ এসে <strong className="text-stone-700">"তথ্য ডাটা কোড কপি করুন"</strong> বাটনে চাপ দিন।</p>
                        <p>২. কোডটি আপনার মোবাইলে হোয়াটসঅ্যাপ বা মেসেঞ্জারে পাঠিয়ে দিন।</p>
                        <p>৩. ফোনে অ্যাপটি চালু করে সেটিংসে এসে বক্সে কোডটি পেস্ট করে <strong className="text-amber-800">"মোবাইলে হিসাব লোড করুন"</strong> বাটনে ট্যাপ দিন। আপনার পিসির সমিতির সকল হিসাব সাথে সাথে ফোনে চলে আসবে!</p>
                      </div>
                    </div>

                    {/* Master Data Reset Control Center */}
                    <div className="bg-red-50/40 rounded-3xl p-6 shadow-sm border border-red-500/20 space-y-4">
                      <h3 className="font-extrabold text-sm flex items-center gap-2 pb-2.5 border-b border-red-100 text-red-800 font-sans">
                        <ShieldAlert className="h-5 w-5 text-red-600 shrink-0" />
                        <span>{language === 'en' ? 'Master Data Reset Control' : 'মাস্টার ডাটা রিসেট ও রি-সেট কন্ট্রোল ⚙️'}</span>
                      </h3>
                      <p className="text-[11px] text-stone-700 font-semibold leading-relaxed font-sans">
                        {language === 'en' 
                          ? 'Wipe out or reset all records. Warning: This action cannot be reversed! Please download a backup code first.' 
                          : 'সমিতির সকল তথ্য রিসেট বা সম্পূর্ণ মুছে ফেলার লাইভ কন্ট্রোল প্যানেল। এই অপশন ব্যবহারের পূর্বে অনুগ্রহ করে উপরের অংশ থেকে একটি চিরস্থায়ী ব্যাকআপ ফাইল বা কোড সংরক্ষণ করে রাখুন।'}
                      </p>
                      
                      <div className="grid grid-cols-1 gap-2.5 pt-1 font-bold font-sans">
                        {/* Option 1: Factory default reset */}
                        <button
                          type="button"
                          onClick={() => {
                            setResetType('factory');
                            setResetModalOpen(true);
                            setResetConfirmText('');
                          }}
                          className="w-full py-2.5 px-4 rounded-xl bg-orange-600 hover:bg-orange-700 active:scale-95 text-white text-[11px] font-extrabold tracking-wide transition duration-150 cursor-pointer flex items-center justify-center gap-1.5 shadow-sm"
                        >
                          <RotateCcw className="h-4 w-4 shrink-0" />
                          <span>{language === 'en' ? '1. Factory Reset (Sample Data)' : '১. ফ্যাক্টরি রিসেট (নমুনা তথ্যে ফেরত)'}</span>
                        </button>

                        {/* Option 2: Pure clean wipe reset */}
                        <button
                          type="button"
                          onClick={() => {
                            setResetType('wipe');
                            setResetModalOpen(true);
                            setResetConfirmText('');
                          }}
                          className="w-full py-2.5 px-4 rounded-xl bg-red-700 hover:bg-red-800 active:scale-95 text-white text-[11px] font-black tracking-wide transition duration-150 cursor-pointer flex items-center justify-center gap-1.5 shadow-md"
                        >
                          <Trash2 className="h-4 w-4 shrink-0" />
                          <span>{language === 'en' ? '2. Wipe All Data (Empty Database)' : '২. সমগ্র ডাটা মুছুন (০ সদস্য ও ট্রানজেকশন)'}</span>
                        </button>
                      </div>

                      <div className="bg-white border border-red-200 p-3 rounded-2xl text-[9.5px] text-red-800 font-extrabold leading-relaxed flex items-start gap-1.5 font-sans">
                        <span className="text-sm shrink-0">⚠️</span>
                        <span>
                          {language === 'en' 
                            ? 'Warning: Running clear operations clears of everything. Recovery of deleted entries is completely impossible!' 
                            : 'সতর্কীকরণ: এন্ট্রি ডিলিট বা রিসেট ডাবল-কনফার্ম হওয়ার পর ক্লাউড সার্ভার হতে ডাটা চিরতরে মুছে যায়, আইটি অ্যাডমিন দ্বারাও ডাটা উদ্ধার করা সম্ভব নয়!'}
                        </span>
                      </div>
                    </div>

                    {/* Association Logo Uploader Widget */}
                    <div className="bg-white rounded-3xl p-5 shadow-sm border border-[#E2E7F0] space-y-4">
                      <h3 className="font-extrabold text-xs flex items-center gap-2 pb-2.5 border-b border-stone-100 text-[#0F213E]">
                        <ImageIcon className="h-4.5 w-4.5 text-[#C6933A] shrink-0" />
                        <span>{language === 'en' ? 'Association Brand Logo' : '🖼️ সংসদের কাস্টম লোগো পরিবর্তন'}</span>
                      </h3>
                      
                      <div className="flex flex-col items-center gap-4 text-center">
                        <div className="relative group shrink-0">
                          <img 
                            src={logoUrl} 
                            alt="Preview Logo" 
                            className="w-24 h-24 rounded-full object-cover shadow-md border-2 border-[#C6933A]"
                            referrerPolicy="no-referrer"
                          />
                          <div className="absolute inset-0 bg-black/40 rounded-full opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-[10px] font-bold">
                            {language === 'en' ? 'Logo' : 'লোগো প্রিভিউ'}
                          </div>
                        </div>

                        <div className="w-full space-y-2">
                          <p className="text-[10px] text-zinc-500 font-medium leading-relaxed">
                            {language === 'en' 
                              ? 'Upload a custom square logo (.png, .jpg). It will be saved globally and update across all users.' 
                              : 'সমিতির কোনো কাস্টম লোগো থাকলে তা এখানে আপলোড করুন। এটি অটো-ক্রপ হয়ে সিস্টেমে সংরক্ষণ করা হবে এবং সবার স্ক্রিনে দেখা যাবে।'}
                          </p>

                          <div className="flex items-center justify-center gap-2">
                            <label className="flex items-center gap-1.5 py-2 px-4 rounded-xl bg-[#0F213E] hover:bg-[#162C4E] active:scale-95 transition-all text-white text-[11px] font-bold cursor-pointer shadow-sm">
                              <Upload className="h-3.5 w-3.5 shrink-0 text-[#D8A24A]" />
                              <span>{language === 'en' ? 'Upload Image' : 'ছবি আপলোড করুন 📁'}</span>
                              <input 
                                type="file" 
                                accept="image/*" 
                                onChange={handleLogoUpload} 
                                className="hidden"
                              />
                            </label>

                            {logoUrl !== '/icon.svg' && (
                              <button
                                type="button"
                                onClick={handleResetLogo}
                                className="flex items-center gap-1.5 py-2 px-3.5 rounded-xl bg-stone-100 hover:bg-stone-200 active:scale-95 transition-all text-stone-700 text-[11px] font-bold cursor-pointer"
                              >
                                <span>{language === 'en' ? 'Reset' : 'রিসেট 🔄'}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                  </div>

                  {/* Right Column: Deep Data Registers (Read / Edit / Delete) */}
                  <div className="lg:col-span-2 space-y-6">
                    
                    {/* Database Registry Panel */}
                    <div className="bg-white rounded-3xl p-4 sm:p-5 md:p-6 shadow-sm border border-[#E2E7F0] space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-stone-100">
                        <div className="flex items-center gap-2">
                          <Database className="h-4.5 w-4.5 text-[#0F213E]" />
                          <h3 className="font-extrabold text-[#0F213E] text-xs md:text-sm">
                            {language === 'en' ? 'Database Registry Lists' : 'লাইভ ডাটাবেজ রেজিস্ট্রি ও তথ্য সংশোধন'}
                          </h3>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setActiveTab('data_manager')}
                            className="text-[11px] bg-[#0F213E] hover:bg-[#1A3561] text-[#D8A24A] font-extrabold py-1.5 px-3 rounded-lg transition cursor-pointer"
                          >
                            {language === 'en' ? 'Open Master Editor ↗' : 'সকল তথ্য ব্যবস্থাপনা মেনু খুলুন ↗'}
                          </button>
                          <span className="text-[10px] bg-[#FDF8EC] text-[#0F213E] border border-[#C6933A]/40 font-bold py-1 px-2.5 rounded-md">
                            {language === 'en' ? 'Live Editor Mode' : 'লাইভ ডাটা এডিটর'}
                          </span>
                        </div>
                      </div>

                      {/* Notification Banner */}
                      {settingsFeedback && (
                        <div className={`p-3 rounded-xl border flex items-center gap-2 text-xs font-bold animate-in fade-in duration-200 ${
                          settingsFeedback.type === 'success' 
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800' 
                            : 'bg-red-50 border-red-200 text-red-800'
                        }`}>
                          <ShieldCheck className="h-4 w-4 shrink-0" />
                          <span className="flex-1 text-left">{settingsFeedback.text}</span>
                        </div>
                      )}

                      {/* Database Category Selection Pills */}
                      <div className="flex overflow-x-auto flex-nowrap no-scrollbar gap-1.5 md:gap-2 pb-1">
                        {[
                          { id: 'members', label: language === 'en' ? 'Members' : 'সদস্য খতিয়ান', count: members.length, icon: Users },
                          { id: 'deposits', label: language === 'en' ? 'Deposits' : 'আমানত সংগ্রহ', count: deposits.length, icon: Wallet },
                          { id: 'loans', label: language === 'en' ? 'One-Time Loans' : 'এককালীন ঋণ হিসাব', count: loans.length, icon: Coins },
                          { id: 'transactions', label: language === 'en' ? 'Expenses/Incomes' : 'আয় ও ব্যয় পোস্টিং', count: incomes.length + expenses.length, icon: ArrowDownUp },
                          { id: 'bank', label: language === 'en' ? 'Bank Ledger' : 'ব্যাংক হিসাব', count: bankTransactions.length, icon: Building2 }
                        ].map((pill) => {
                          const IconComponent = pill.icon;
                          const isSelectedCategory = managedCategory === pill.id;
                          return (
                            <button
                              key={pill.id}
                              type="button"
                              onClick={() => {
                                setManagedCategory(pill.id as any);
                                setSettingsSearchText('');
                              }}
                              className={`min-h-[38px] py-1.5 px-3 rounded-xl border text-[11px] font-bold transition-all flex items-center gap-1.5 cursor-pointer select-none whitespace-nowrap shrink-0 ${
                                isSelectedCategory 
                                  ? 'bg-[#0F213E] border-[#0F213E] text-white shadow' 
                                  : 'bg-stone-50 hover:bg-stone-100 border-stone-200 text-stone-700'
                              }`}
                            >
                              <IconComponent className="h-3.5 w-3.5" />
                              <span>{pill.label}</span>
                              <span className={`text-[9px] py-0.5 px-1.5 rounded-full ${isSelectedCategory ? 'bg-[#C6933A] text-[#0F213E]' : 'bg-stone-200 text-stone-600'}`}>
                                {toBanglaNumber(pill.count)}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Live Search Filter Box */}
                      <div className="relative pt-1">
                        <input
                          type="text"
                          placeholder={
                            managedCategory === 'members' ? (language === 'en' ? 'Search members by name, code or mobile...' : 'নাম, সদস্য কোড বা মোবাইল নাম্বার দিয়ে খুঁজুন...') :
                            managedCategory === 'deposits' ? (language === 'en' ? 'Search deposits by member, note description...' : 'সদস্যের নাম বা বিবরণী দিয়ে আমানত খোঁজেন...') :
                            managedCategory === 'loans' ? (language === 'en' ? 'Search loans by borrower name, details...' : 'ঋণগ্রহীতার নাম বা মন্তব্য দিয়ে ঋণ খোঁজেন...') :
                            managedCategory === 'transactions' ? (language === 'en' ? 'Search details, category note...' : 'খাত বা মন্তব্য দিয়ে আয়-ব্যয় লেনদেন খোঁজেন...') :
                            (language === 'en' ? 'Search bank name, voucher note...' : 'ব্যাংক হিসাবের নাম বা মন্তব্য দিয়ে খোঁজেন...')
                          }
                          value={settingsSearchText}
                          onChange={(e) => setSettingsSearchText(e.target.value)}
                          className="w-full text-xs placeholder:text-stone-400 p-2.5 pl-8 rounded-xl border border-stone-300 font-semibold focus:ring-1 focus:ring-emerald-700 outline-none"
                        />
                        <div className="absolute top-2.5 left-2.5 text-stone-400 text-xs font-bold pt-0.5">
                          🔍
                        </div>
                      </div>

                      {/* Filtered Data List Table Container */}
                      <div className="border border-stone-200 rounded-2xl overflow-hidden bg-stone-50">
                        <div className="overflow-x-auto max-h-96">
                          <table className="w-full text-left border-collapse font-sans text-xs">
                            <thead>
                              <tr className="bg-stone-100 text-stone-700 border-b border-stone-200 font-bold select-none text-[10px] md:text-[10.5px]">
                                {managedCategory === 'members' && (
                                  <>
                                    <th className="py-2.5 px-3 text-left w-20">{language === 'en' ? 'Code' : 'কোড'}</th>
                                    <th className="py-2.5 px-3 text-left">{language === 'en' ? 'Full Name' : 'সদস্যের নাম'}</th>
                                    <th className="py-2.5 px-3 text-left">{language === 'en' ? 'Mobile' : 'মোবাইল নাম্বার'}</th>
                                    <th className="py-2.5 px-3 text-center w-20">{language === 'en' ? 'Actions' : 'কন্ট্রোল'}</th>
                                  </>
                                )}

                                {managedCategory === 'deposits' && (
                                  <>
                                    <th className="py-2.5 px-3 text-left">{language === 'en' ? 'Member Name' : 'আমানতকারী'}</th>
                                    <th className="py-2.5 px-3 text-center w-24">{language === 'en' ? 'Amount' : 'টাকার পরিমাণ'}</th>
                                    <th className="py-2.5 px-3 text-center w-16">{language === 'en' ? 'Type' : 'ধরণ'}</th>
                                    <th className="py-2.5 px-3 text-left">{language === 'en' ? 'Date & Info' : 'তারিখ ও বিবরণ'}</th>
                                    <th className="py-2.5 px-3 text-center w-20">{language === 'en' ? 'Actions' : 'কন্ট্রোল'}</th>
                                  </>
                                )}

                                {managedCategory === 'loans' && (
                                  <>
                                    <th className="py-2.5 px-3 text-left">{language === 'en' ? 'Borrower' : 'ঋণগ্রহীতা'}</th>
                                    <th className="py-2.5 px-3 text-center w-24">{language === 'en' ? 'Amount' : 'ঋণের পরিমাণ'}</th>
                                    <th className="py-2.5 px-3 text-center w-16">{language === 'en' ? 'Type' : 'লেনদেন'}</th>
                                    <th className="py-2.5 px-3 text-left">{language === 'en' ? 'Date & Notes' : 'তারিখ ও নোট'}</th>
                                    <th className="py-2.5 px-3 text-center w-20">{language === 'en' ? 'Actions' : 'কন্ট্রোল'}</th>
                                  </>
                                )}

                                {managedCategory === 'transactions' && (
                                  <>
                                    <th className="py-2.5 px-3 text-left">{language === 'en' ? 'Category' : 'খাত/ক্যাটাগরি'}</th>
                                    <th className="py-2.5 px-3 text-center w-24">{language === 'en' ? 'Amount' : 'টাকার পরিমাণ'}</th>
                                    <th className="py-2.5 px-3 text-center w-16">{language === 'en' ? 'Type' : 'ধরণ'}</th>
                                    <th className="py-2.5 px-3 text-left">{language === 'en' ? 'Date' : 'তারিখ'}</th>
                                    <th className="py-2.5 px-3 text-center w-20">{language === 'en' ? 'Actions' : 'কন্ট্রোল'}</th>
                                  </>
                                )}

                                {managedCategory === 'bank' && (
                                  <>
                                    <th className="py-2.5 px-3 text-left">{language === 'en' ? 'Bank Account Name' : 'ব্যাংক হিসাব'}</th>
                                    <th className="py-2.5 px-3 text-center w-24">{language === 'en' ? 'Amount' : 'লেনদেনের পরিমাণ'}</th>
                                    <th className="py-2.5 px-3 text-center w-16">{language === 'en' ? 'Type' : 'প্রকার'}</th>
                                    <th className="py-2.5 px-3 text-left">{language === 'en' ? 'Date & Info' : 'তারিখ ও বিবরণ'}</th>
                                    <th className="py-2.5 px-3 text-center w-20">{language === 'en' ? 'Actions' : 'কন্ট্রোল'}</th>
                                  </>
                                )}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-stone-200">
                              {getFilteredItems().length > 0 ? (
                                getFilteredItems().map((item: any) => {
                                    return (
                                      <tr key={item.id} className="hover:bg-white text-stone-800 font-semibold text-[10.5px] leading-tight select-none">
                                        {managedCategory === 'members' && (
                                          <>
                                            <td className="py-2 px-3 font-mono font-bold text-[#0F213E] border-r border-stone-200">{item.id}</td>
                                            <td className="py-2 px-3 text-stone-900 border-r border-stone-200 font-extrabold">{item.name}</td>
                                            <td className="py-2 px-3 border-r border-stone-200 font-mono text-stone-600">{item.mobile || '—'}</td>
                                          </>
                                        )}

                                        {managedCategory === 'deposits' && (
                                          <>
                                            <td className="py-2 px-3 font-extrabold text-stone-900 border-r border-stone-200">
                                              {members.find(m => m.id === item.memberId)?.name || (language === 'en' ? 'Unknown Member' : 'অজানা সদস্য')}
                                            </td>
                                            <td className="py-2 px-3 text-center border-r border-stone-200 font-mono font-bold">
                                              {formatBengaliCurrency(item.amount)}
                                            </td>
                                            <td className="py-2 px-3 text-center border-r border-stone-200">
                                              <span className={`px-1.5 py-0.5 rounded text-[8px] font-extrabold ${item.type === 'deposit' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
                                                {item.type === 'deposit' ? (language === 'en' ? 'Recv' : 'জমা') : (language === 'en' ? 'Ret' : 'ফেরত')}
                                              </span>
                                            </td>
                                            <td className="py-2 px-3 text-stone-600 border-r border-stone-200 text-[10px]">
                                              <div className="font-mono">{item.date}</div>
                                              <div className="text-[9.5px] text-stone-500 truncate max-w-[120px]" title={item.note}>{item.note || '—'}</div>
                                            </td>
                                          </>
                                        )}

                                        {managedCategory === 'loans' && (
                                          <>
                                            <td className="py-2 px-3 font-extrabold text-stone-900 border-r border-stone-200">
                                              {item.memberId ? members.find(m => m.id === item.memberId)?.name : item.borrowerName}
                                              {item.memberId && <span className="bg-emerald-50 text-emerald-700 text-[7px] px-1 rounded ml-1 font-bold">সদস্য</span>}
                                            </td>
                                            <td className="py-2 px-3 text-center border-r border-stone-200 font-mono font-bold">
                                              {formatBengaliCurrency(item.amount)}
                                            </td>
                                            <td className="py-2 px-3 text-center border-r border-stone-200">
                                              <span className={`px-1.5 py-0.5 rounded text-[8px] font-extrabold ${item.type === 'give' ? 'bg-amber-50 text-amber-800 border border-amber-200' : 'bg-blue-50 text-blue-800 border border-blue-200'}`}>
                                                {item.type === 'give' ? (language === 'en' ? 'Given' : 'প্রদান') : (language === 'en' ? 'Paid' : 'ফেরত')}
                                              </span>
                                            </td>
                                            <td className="py-2 px-3 text-stone-600 border-r border-stone-200 text-[10px]">
                                              <div className="font-mono">{item.date}</div>
                                              <div className="text-[9.5px] text-stone-500 truncate max-w-[120px]" title={item.note}>{item.note || '—'}</div>
                                            </td>
                                          </>
                                        )}

                                        {managedCategory === 'transactions' && (
                                          <>
                                            <td className="py-2 px-3 border-r border-stone-200">
                                              <div className="font-extrabold text-stone-900">{item.category}</div>
                                              <div className="text-[9.5px] text-stone-500 truncate max-w-[120px]" title={item.note}>{item.note}</div>
                                            </td>
                                            <td className="py-2 px-3 text-center border-r border-stone-200 font-mono font-bold">
                                              {formatBengaliCurrency(item.amount)}
                                            </td>
                                            <td className="py-2 px-3 text-center border-r border-stone-200">
                                              <span className={`px-1.5 py-0.5 rounded text-[8px] font-extrabold ${item.txType === 'income' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
                                                {item.txType === 'income' ? (language === 'en' ? 'Income' : 'আয়') : (language === 'en' ? 'Expense' : 'ব্যয়')}
                                              </span>
                                            </td>
                                            <td className="py-2 px-3 text-[10px] border-r border-stone-200 font-mono text-stone-600">
                                              {item.date}
                                            </td>
                                          </>
                                        )}

                                        {managedCategory === 'bank' && (
                                          <>
                                            <td className="py-2 px-3 font-extrabold text-stone-900 border-r border-stone-200">{item.bankName}</td>
                                            <td className="py-2 px-3 text-center border-r border-stone-200 font-mono font-bold">
                                              {formatBengaliCurrency(item.amount)}
                                            </td>
                                            <td className="py-2 px-3 text-center border-r border-stone-200">
                                              <span className={`px-1.5 py-0.5 rounded text-[8px] font-extrabold ${
                                                item.type === 'deposit'
                                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                                  : item.type === 'profit'
                                                  ? 'bg-amber-50 text-amber-800 border border-amber-300'
                                                  : 'bg-red-50 text-red-700 border border-red-200'
                                              }`}>
                                                {item.type === 'deposit'
                                                  ? (language === 'en' ? 'Deposit' : 'জমা')
                                                  : item.type === 'profit'
                                                  ? (language === 'en' ? 'Profit' : 'লভ্যাংশ')
                                                  : (language === 'en' ? 'Withdraw' : 'উত্তোলন')}
                                              </span>
                                            </td>
                                            <td className="py-2 px-3 text-stone-600 border-r border-stone-200 text-[10px]">
                                              <div className="font-mono">{item.date}</div>
                                              <div className="text-[9.5px] text-stone-500 truncate max-w-[120px]" title={item.note}>{item.note || '—'}</div>
                                            </td>
                                          </>
                                        )}

                                        {/* Action controller buttons */}
                                        <td className="py-1 px-1 text-center">
                                          <div className="flex items-center justify-center gap-1 font-bold">
                                            <button
                                              type="button"
                                              onClick={() => {
                                                const realCat = managedCategory === 'transactions' ? 'transactions' : managedCategory;
                                                startEditing(realCat as any, item);
                                              }}
                                              className="p-1.5 rounded bg-stone-100 hover:bg-emerald-50 text-stone-500 hover:text-emerald-800 transition cursor-pointer"
                                              title={language === 'en' ? 'Edit Record' : 'সম্পাদনা করুন'}
                                            >
                                              <Edit className="h-3.5 w-3.5" />
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                let itemLabel = '';
                                                if (managedCategory === 'members') {
                                                  itemLabel = item.name || item.id;
                                                } else if (managedCategory === 'deposits') {
                                                  const mName = members.find(m => m.id === item.memberId)?.name || item.memberId;
                                                  itemLabel = `${mName} (${formatBengaliCurrency(item.amount)})`;
                                                } else if (managedCategory === 'loans') {
                                                  const bName = item.borrowerName || members.find(m => m.id === item.memberId)?.name || item.id;
                                                  itemLabel = `${bName} (${formatBengaliCurrency(item.amount)})`;
                                                } else if (managedCategory === 'transactions') {
                                                  itemLabel = `${item.category} (${formatBengaliCurrency(item.amount)})`;
                                                } else if (managedCategory === 'bank') {
                                                  itemLabel = `${item.bankName} (${formatBengaliCurrency(item.amount)})`;
                                                }
                                                setDeleteConfirmItem({
                                                  category: managedCategory,
                                                  id: item.id,
                                                  label: itemLabel
                                                });
                                              }}
                                              className="p-1.5 rounded bg-stone-100 hover:bg-red-100 text-stone-500 hover:text-red-700 transition cursor-pointer"
                                              title={language === 'en' ? 'Delete Record' : 'মুছে ফেলুন'}
                                            >
                                              <Trash2 className="h-3.5 w-3.5" />
                                            </button>
                                          </div>
                                        </td>
                                      </tr>
                                    );
                                  })
                                ) : (
                                  <tr>
                                    <td colSpan={5} className="py-8 px-4 text-center text-stone-400 font-bold">
                                      {language === 'en' ? 'No records matching query found.' : 'খোঁজকৃত তথ্যের সাথে মিলে যাওয়ার মতো তথ্য ডাটাবেজে নেই।'}
                                    </td>
                                  </tr>
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>

                      </div>

                    </div>

                  </div>

                  {/* System Version info */}
                  <div className="text-center py-4 bg-white/60 border border-stone-200/60 rounded-3xl p-5 text-[11px] text-stone-500 font-bold max-w-md mx-auto space-y-1.5 shadow-xs leading-normal">
                    <p className="text-[#0F213E] font-black">
                      {language === 'en' ? 'Smriti Sangsad Management System' : 'স্মৃতি সংসদ ম্যানেজমেন্ট সিস্টেম'}
                    </p>
                    <p className="text-[10px] text-stone-400 font-medium font-mono">v1.2.0 (Stable Build)</p>
                  </div>
                  
                </div>
            )}

            {/* Edit Modal Overlay */}
            {editingItem && (
              <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4 bg-stone-950/40 backdrop-blur-xs">
                <div className="fixed inset-0 cursor-pointer" onClick={() => setEditingItem(null)} />
                <div className="relative bg-white rounded-3xl border border-stone-200 shadow-2xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-5 sm:p-6 z-10 animate-in fade-in zoom-in-95 leading-normal">
                  {/* Form header */}
                  <div className="pb-3 border-b border-stone-200 flex items-center justify-between mb-4 select-none">
                    <h3 className="font-extrabold text-stone-900 text-xs md:text-sm flex items-center gap-1.5">
                      <Edit className="h-4 w-4 text-[#0F213E]" />
                      <span>{language === 'en' ? 'Edit Fund Record' : 'তহবিল তথ্য সংশোধন ফরম ✏️'}</span>
                    </h3>
                    <button type="button" onClick={() => setEditingItem(null)} className="p-1.5 rounded hover:bg-stone-100 text-stone-400 hover:text-stone-700">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  
                  {/* Dynamic form inputs based on editingItem.category */}
                  <form onSubmit={(e) => {
                    e.preventDefault();
                    handleSaveSettingsItem(editingItem.category, editingItem.id, editingItem.data);
                  }} className="space-y-4 text-xs font-semibold text-stone-800">
                    {editingItem.category === 'members' && (
                      <>
                        <div>
                          <label className="block text-stone-600 font-bold mb-1">{language === 'en' ? 'Member Name:' : 'সদস্যের নাম:'}</label>
                          <input 
                            type="text" 
                            value={editingItem.data.name || ''} 
                            onChange={(e) => setEditingItem({ ...editingItem, data: { ...editingItem.data, name: e.target.value } })}
                            className="w-full p-2.5 rounded-lg border border-stone-300 font-bold focus:ring-1 focus:ring-[#C6933A] outline-none"
                            required 
                          />
                        </div>
                        <div>
                          <label className="block text-stone-600 font-bold mb-1">{language === 'en' ? 'Member Code:' : 'সদস্য কোড (উদা: S-25):'}</label>
                          <input 
                            type="text" 
                            value={editingItem.data.id || ''} 
                            disabled
                            className="w-full p-2.5 rounded-lg border border-stone-200 font-bold bg-stone-100 text-stone-500 cursor-not-allowed outline-none select-none"
                          />
                        </div>
                        <div>
                          <label className="block text-stone-600 font-bold mb-1">{language === 'en' ? 'Mobile Number:' : 'মোবাইল নাম্বার:'}</label>
                          <input 
                            type="text" 
                            value={editingItem.data.mobile || ''} 
                            onChange={(e) => setEditingItem({ ...editingItem, data: { ...editingItem.data, mobile: e.target.value } })}
                            className="w-full p-2.5 rounded-lg border border-stone-300 font-bold focus:ring-1 focus:ring-[#C6933A] outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-stone-600 font-bold mb-1">{language === 'en' ? 'Custom Password:' : 'লগইন গোপন পাসওয়ার্ড:'}</label>
                          <input 
                            type="text" 
                            value={editingItem.data.password || ''} 
                            placeholder={language === 'en' ? 'Password default: Last 4 digits of phone' : 'ডিফল্ট পাসওয়ার্ড: মোবাইলের শেষ ৪ সংখ্যা বা ১২৩৪'}
                            onChange={(e) => setEditingItem({ ...editingItem, data: { ...editingItem.data, password: e.target.value } })}
                            className="w-full p-2.5 rounded-lg border border-stone-300 font-bold focus:ring-1 focus:ring-[#C6933A] outline-none"
                          />
                        </div>
                      </>
                    )}

                    {editingItem.category === 'deposits' && (
                      <>
                        <div>
                          <label className="block text-stone-600 font-bold mb-1">{language === 'en' ? 'Select Member:' : 'সংযুক্ত সদস্য খতিয়ান:'}</label>
                          <select 
                            value={editingItem.data.memberId || ''} 
                            onChange={(e) => setEditingItem({ ...editingItem, data: { ...editingItem.data, memberId: e.target.value } })}
                            className="w-full p-2.5 rounded-lg border border-stone-300 font-bold focus:ring-1 focus:ring-[#C6933A] outline-none bg-stone-50"
                          >
                            {members.map(m => (
                              <option key={m.id} value={m.id}>{m.name} ({m.id})</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-stone-600 font-bold mb-1">{language === 'en' ? 'Amount (Taka):' : 'পরিমাণ (টাকা):'}</label>
                          <input 
                            type="number" 
                            value={editingItem.data.amount || 0} 
                            onChange={(e) => setEditingItem({ ...editingItem, data: { ...editingItem.data, amount: parseFloat(e.target.value) || 0 } })}
                            className="w-full p-2.5 rounded-lg border border-stone-300 font-bold font-mono focus:ring-1 focus:ring-[#C6933A] outline-none"
                            required 
                          />
                        </div>
                        <div>
                          <label className="block text-stone-600 font-bold mb-1">{language === 'en' ? 'Deposit Type:' : 'লেনদেনের ধরণ (জমা / ফেরত):'}</label>
                          <select 
                            value={editingItem.data.type || 'deposit'} 
                            onChange={(e) => setEditingItem({ ...editingItem, data: { ...editingItem.data, type: e.target.value as any } })}
                            className="w-full p-2.5 rounded-lg border border-stone-300 font-bold focus:ring-1 focus:ring-[#C6933A] outline-none bg-stone-50"
                          >
                            <option value="deposit">{language === 'en' ? 'Deposit' : 'সঞ্চয় জমা (Deposit)'}</option>
                            <option value="return">{language === 'en' ? 'Return' : 'সঞ্চয় ফেরত (Return)'}</option>
                          </select>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-stone-600 font-bold mb-1">{language === 'en' ? 'Account Period:' : 'সময়কাল ফিল্টার:'}</label>
                            <select 
                              value={editingItem.data.period || 'since_12_march'} 
                              onChange={(e) => setEditingItem({ ...editingItem, data: { ...editingItem.data, period: e.target.value as any } })}
                              className="w-full p-2.5 rounded-lg border border-stone-300 font-bold focus:ring-1 focus:ring-[#C6933A] outline-none bg-stone-50"
                            >
                              <option value="prior">{periodLabels.priorTitle}</option>
                              <option value="since_12_march">{periodLabels.sinceTitle}</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-stone-600 font-bold mb-1">{language === 'en' ? 'Post Date:' : 'তারিখ:'}</label>
                            <input 
                              type="text" 
                              value={editingItem.data.date || ''} 
                              onChange={(e) => setEditingItem({ ...editingItem, data: { ...editingItem.data, date: e.target.value } })}
                              className="w-full p-2.5 rounded-lg border border-stone-300 font-bold focus:ring-1 focus:ring-[#C6933A] outline-none"
                              required 
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-stone-600 font-bold mb-1">{language === 'en' ? 'Specific Description:' : 'মন্তব্য/মেমো:'}</label>
                          <input 
                            type="text" 
                            value={editingItem.data.note || ''} 
                            onChange={(e) => setEditingItem({ ...editingItem, data: { ...editingItem.data, note: e.target.value } })}
                            className="w-full p-2.5 rounded-lg border border-stone-300 font-bold focus:ring-1 focus:ring-[#C6933A] outline-none"
                          />
                        </div>
                      </>
                    )}

                    {editingItem.category === 'loans' && (
                      <>
                        <div>
                          <label className="block text-stone-600 font-bold mb-1">{language === 'en' ? 'Borrower Member:' : 'ঋণগ্রহীতা সদস্য:'}</label>
                          <select 
                            value={editingItem.data.memberId || ''} 
                            onChange={(e) => {
                              const selectedM = members.find(m => m.id === e.target.value);
                              setEditingItem({ 
                                ...editingItem, 
                                data: { 
                                  ...editingItem.data, 
                                  memberId: e.target.value,
                                  borrowerName: selectedM ? selectedM.name : editingItem.data.borrowerName
                                } 
                              });
                            }}
                            className="w-full p-2.5 rounded-lg border border-stone-300 font-bold focus:ring-1 focus:ring-[#C6933A] outline-none bg-stone-50"
                          >
                            <option value="">{language === 'en' ? '-- Non-Member Borrower --' : '-- সাধারণ বাইরস্থ ঋণগ্রহীতা --'}</option>
                            {members.map(m => (
                              <option key={m.id} value={m.id}>{m.name} ({m.id})</option>
                            ))}
                          </select>
                        </div>
                        {!editingItem.data.memberId && (
                          <div>
                            <label className="block text-stone-600 font-bold mb-1">{language === 'en' ? 'Borrower Name:' : 'ঋণগ্রহীতার নাম (বাইরে):'}</label>
                            <input 
                              type="text" 
                              value={editingItem.data.borrowerName || ''} 
                              onChange={(e) => setEditingItem({ ...editingItem, data: { ...editingItem.data, borrowerName: e.target.value } })}
                              className="w-full p-2.5 rounded-lg border border-stone-300 font-bold focus:ring-1 focus:ring-[#C6933A] outline-none"
                              required 
                            />
                          </div>
                        )}
                        <div>
                          <label className="block text-stone-600 font-bold mb-1">{language === 'en' ? 'Amount (Taka):' : 'পরিমাণ (টাকা):'}</label>
                          <input 
                            type="number" 
                            value={editingItem.data.amount || 0} 
                            onChange={(e) => setEditingItem({ ...editingItem, data: { ...editingItem.data, amount: parseFloat(e.target.value) || 0 } })}
                            className="w-full p-2.5 rounded-lg border border-stone-300 font-bold font-mono focus:ring-1 focus:ring-[#C6933A] outline-none"
                            required 
                          />
                        </div>
                        <div>
                          <label className="block text-stone-600 font-bold mb-1">{language === 'en' ? 'Loan Type:' : 'লেনদেনের ধরণ:'}</label>
                          <select 
                            value={editingItem.data.type || 'give'} 
                            onChange={(e) => setEditingItem({ ...editingItem, data: { ...editingItem.data, type: e.target.value as any } })}
                            className="w-full p-2.5 rounded-lg border border-stone-300 font-bold focus:ring-1 focus:ring-[#C6933A] outline-none bg-stone-50"
                          >
                            <option value="give">{language === 'en' ? 'One-Time Loan Given' : 'এককালীন ঋণ প্রদান (Give)'}</option>
                            <option value="receive">{language === 'en' ? 'Loan Repayment' : 'এককালীন ঋণ ফেরত (Receive)'}</option>
                          </select>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-stone-600 font-bold mb-1">{language === 'en' ? 'Account Period:' : 'সময়কাল:'}</label>
                            <select 
                              value={editingItem.data.period || 'since_12_march'} 
                              onChange={(e) => setEditingItem({ ...editingItem, data: { ...editingItem.data, period: e.target.value as any } })}
                              className="w-full p-2.5 rounded-lg border border-stone-300 font-bold focus:ring-1 focus:ring-[#C6933A] outline-none bg-stone-50"
                            >
                              <option value="prior">{periodLabels.priorTitle}</option>
                              <option value="since_12_march">{periodLabels.sinceTitle}</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-stone-600 font-bold mb-1">{language === 'en' ? 'Post Date:' : 'তারিখ:'}</label>
                            <input 
                              type="text" 
                              value={editingItem.data.date || ''} 
                              onChange={(e) => setEditingItem({ ...editingItem, data: { ...editingItem.data, date: e.target.value } })}
                              className="w-full p-2.5 rounded-lg border border-stone-300 font-bold focus:ring-1 focus:ring-[#C6933A] outline-none"
                              required 
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-stone-600 font-bold mb-1">{language === 'en' ? 'Specific Description:' : 'মন্তব্য/মেমো:'}</label>
                          <input 
                            type="text" 
                            value={editingItem.data.note || ''} 
                            onChange={(e) => setEditingItem({ ...editingItem, data: { ...editingItem.data, note: e.target.value } })}
                            className="w-full p-2.5 rounded-lg border border-stone-300 font-bold focus:ring-1 focus:ring-[#C6933A] outline-none"
                          />
                        </div>
                      </>
                    )}

                    {editingItem.category === 'transactions' && (
                      <>
                        <div>
                          <label className="block text-stone-600 font-bold mb-1">{language === 'en' ? 'Account Ledger Line:' : 'লেনদেনের খাত/ক্যাটাগরি:'}</label>
                          <input 
                            type="text" 
                            value={editingItem.data.category || ''} 
                            onChange={(e) => setEditingItem({ ...editingItem, data: { ...editingItem.data, category: e.target.value } })}
                            className="w-full p-2.5 rounded-lg border border-stone-300 font-bold focus:ring-1 focus:ring-[#C6933A] outline-none"
                            required 
                          />
                        </div>
                        <div>
                          <label className="block text-stone-600 font-bold mb-1">{language === 'en' ? 'Amount (Taka):' : 'পরিমাণ (টাকা):'}</label>
                          <input 
                            type="number" 
                            value={editingItem.data.amount || 0} 
                            onChange={(e) => setEditingItem({ ...editingItem, data: { ...editingItem.data, amount: parseFloat(e.target.value) || 0 } })}
                            className="w-full p-2.5 rounded-lg border border-stone-300 font-bold font-mono focus:ring-1 focus:ring-[#C6933A] outline-none"
                            required 
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-stone-600 font-bold mb-1">{language === 'en' ? 'Accounting Period:' : 'সময়কাল:'}</label>
                            <select 
                              value={editingItem.data.period || 'since_12_march'} 
                              onChange={(e) => setEditingItem({ ...editingItem, data: { ...editingItem.data, period: e.target.value as any } })}
                              className="w-full p-2.5 rounded-lg border border-stone-300 font-bold focus:ring-1 focus:ring-[#C6933A] outline-none bg-stone-50"
                            >
                              <option value="prior">{periodLabels.priorTitle}</option>
                              <option value="since_12_march">{periodLabels.sinceTitle}</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-stone-600 font-bold mb-1">{language === 'en' ? 'Date:' : 'তারিখ:'}</label>
                            <input 
                              type="text" 
                              value={editingItem.data.date || ''} 
                              onChange={(e) => setEditingItem({ ...editingItem, data: { ...editingItem.data, date: e.target.value } })}
                              className="w-full p-2.5 rounded-lg border border-stone-300 font-bold focus:ring-1 focus:ring-[#C6933A] outline-none"
                              required 
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-stone-600 font-bold mb-1">{language === 'en' ? 'Voucher Memo Note:' : 'মন্তব্য/রসিদ নোট:'}</label>
                          <input 
                            type="text" 
                            value={editingItem.data.note || ''} 
                            onChange={(e) => setEditingItem({ ...editingItem, data: { ...editingItem.data, note: e.target.value } })}
                            className="w-full p-2.5 rounded-lg border border-stone-300 font-bold focus:ring-1 focus:ring-[#C6933A] outline-none"
                          />
                        </div>
                      </>
                    )}

                    {editingItem.category === 'bank' && (
                      <>
                        <div>
                          <label className="block text-stone-600 font-bold mb-1">{language === 'en' ? 'Bank Account Name:' : 'ব্যাংক হিসাবের নাম:'}</label>
                          <input 
                            type="text" 
                            value={editingItem.data.bankName || ''} 
                            onChange={(e) => setEditingItem({ ...editingItem, data: { ...editingItem.data, bankName: e.target.value } })}
                            className="w-full p-2.5 rounded-lg border border-stone-300 font-bold focus:ring-1 focus:ring-[#C6933A] outline-none"
                            required 
                          />
                        </div>
                        <div>
                          <label className="block text-stone-600 font-bold mb-1">{language === 'en' ? 'Amount (Taka):' : 'পরিমাণ (টাকা):'}</label>
                          <input 
                            type="number" 
                            value={editingItem.data.amount || 0} 
                            onChange={(e) => setEditingItem({ ...editingItem, data: { ...editingItem.data, amount: parseFloat(e.target.value) || 0 } })}
                            className="w-full p-2.5 rounded-lg border border-stone-300 font-bold font-mono focus:ring-1 focus:ring-[#C6933A] outline-none"
                            required 
                          />
                        </div>
                        <div>
                          <label className="block text-stone-600 font-bold mb-1">{language === 'en' ? 'Deposit / Withdrawal:' : 'লেনদেনের ধরণ:'}</label>
                          <select 
                            value={editingItem.data.type || 'deposit'} 
                            onChange={(e) => setEditingItem({ ...editingItem, data: { ...editingItem.data, type: e.target.value as any } })}
                            className="w-full p-2.5 rounded-lg border border-stone-300 font-bold focus:ring-1 focus:ring-[#C6933A] outline-none bg-stone-50"
                          >
                            <option value="deposit">{language === 'en' ? 'Deposit (ব্যাংক জমা)' : 'ব্যাংক আমানত জমা (Deposit)'}</option>
                            <option value="profit">{language === 'en' ? 'Bank Profit (ব্যাংক প্রদত্ত লভ্যাংশ)' : 'ব্যাংক প্রদত্ত লভ্যাংশ (Profit)'}</option>
                            <option value="withdraw">{language === 'en' ? 'Withdraw (ব্যাংক উত্তোলন)' : 'ব্যাংক থেকে উত্তোলন (Withdraw)'}</option>
                          </select>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-stone-600 font-bold mb-1">{language === 'en' ? 'Accounting Period:' : 'সময়কাল:'}</label>
                            <select 
                              value={editingItem.data.period || 'since_12_march'} 
                              onChange={(e) => setEditingItem({ ...editingItem, data: { ...editingItem.data, period: e.target.value as any } })}
                              className="w-full p-2.5 rounded-lg border border-stone-300 font-bold focus:ring-1 focus:ring-[#C6933A] outline-none bg-stone-50"
                            >
                              <option value="prior">{periodLabels.priorTitle}</option>
                              <option value="since_12_march">{periodLabels.sinceTitle}</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-stone-600 font-bold mb-1">{language === 'en' ? 'Post Date:' : 'তারিখ:'}</label>
                            <input 
                              type="text" 
                              value={editingItem.data.date || ''} 
                              onChange={(e) => setEditingItem({ ...editingItem, data: { ...editingItem.data, date: e.target.value } })}
                              className="w-full p-2.5 rounded-lg border border-stone-300 font-bold focus:ring-1 focus:ring-[#C6933A] outline-none"
                              required 
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-stone-600 font-bold mb-1">{language === 'en' ? 'Voucher Memoir Note:' : 'মন্তব্য/রসিদ ভাউচার:'}</label>
                          <input 
                            type="text" 
                            value={editingItem.data.note || ''} 
                            onChange={(e) => setEditingItem({ ...editingItem, data: { ...editingItem.data, note: e.target.value } })}
                            className="w-full p-2.5 rounded-lg border border-stone-300 font-bold focus:ring-1 focus:ring-[#C6933A] outline-none"
                          />
                        </div>
                      </>
                    )}

                    {/* Action Footer */}
                    <div className="pt-4 border-t border-stone-200 flex items-center justify-end gap-2 text-xs">
                      <button 
                        type="button" 
                        onClick={() => setEditingItem(null)} 
                        className="py-2 px-4 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold cursor-pointer"
                      >
                        {language === 'en' ? 'Cancel' : 'বাতিল'}
                      </button>
                      <button 
                        type="submit" 
                        className="py-2 px-5 rounded-lg bg-[#0F213E] hover:bg-[#162C4E] text-white flex items-center gap-1 font-extrabold cursor-pointer"
                      >
                        <Save className="h-4 w-4 text-[#D8A24A]" />
                        <span>{language === 'en' ? 'Save Changes' : 'সংরক্ষণ করুন'}</span>
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* Delete Confirmation Modal Overlay */}
            {deleteConfirmItem && (
              <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4 bg-stone-950/45 backdrop-blur-xs">
                <div className="fixed inset-0 cursor-pointer" onClick={() => setDeleteConfirmItem(null)} />
                <div className="relative bg-white rounded-3xl border border-stone-200 shadow-2xl max-w-sm w-full max-h-[90dvh] overflow-y-auto p-5 sm:p-6 z-10 animate-in fade-in zoom-in-95 leading-normal text-left">
                  {/* Header */}
                  <div className="pb-3 border-b border-stone-200 flex items-center justify-between mb-4 select-none">
                    <h3 className="font-extrabold text-red-700 text-xs md:text-sm flex items-center gap-1.5">
                      <span className="p-1 rounded bg-red-50 text-red-600">🚨</span>
                      <span>{language === 'en' ? 'Confirm Permanent Deletion' : 'চিরতরে মুছে ফেলার অনুমতি'}</span>
                    </h3>
                    <button type="button" onClick={() => setDeleteConfirmItem(null)} className="p-1.5 rounded hover:bg-stone-100 text-stone-400 hover:text-stone-700">
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Body Content */}
                  <div className="space-y-4 text-xs font-semibold text-stone-800 py-1">
                    <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-[11px] leading-relaxed">
                      {language === 'en' 
                        ? 'Warning: This action is completely irreversible. All associated details and states for this entry will be removed.' 
                        : 'সতর্কতা: এই পদক্ষেপটি সম্পূর্ণ অপরিবর্তনযোগ্য। এই খতিয়ান বা সদস্য সম্পর্কিত সমস্ত তথ্য ও রেকর্ড ডাটাবেজ থেকে চিরতরে মুছে যাবে।'}
                    </div>

                    <div className="bg-stone-50 p-3.5 rounded-xl border border-stone-200 space-y-1">
                      <span className="text-[9px] text-stone-500 uppercase block font-extrabold tracking-wider">
                        {language === 'en' ? 'Selected Target Entry:' : 'বাছাইকৃত তথ্য বিবরণী:'}
                      </span>
                      <div className="text-[11.5px] font-extrabold text-stone-950">
                        {deleteConfirmItem.label}
                      </div>
                      <div className="text-[9.5px] font-mono text-stone-500">
                        ID: {deleteConfirmItem.id}
                      </div>
                    </div>
                  </div>

                  {/* Actions Footer */}
                  <div className="pt-4 border-t border-stone-200 flex items-center justify-end gap-2 text-xs">
                    <button 
                      type="button" 
                      onClick={() => setDeleteConfirmItem(null)} 
                      className="py-2 px-3.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold cursor-pointer"
                    >
                      {language === 'en' ? 'Cancel' : 'বাতিল'}
                    </button>
                    <button 
                      type="button"
                      onClick={() => {
                        handleDeleteSettingsItem(deleteConfirmItem.category, deleteConfirmItem.id);
                        setDeleteConfirmItem(null);
                      }}
                      className="py-2 px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white flex items-center gap-1 font-extrabold cursor-pointer border-b-2 border-red-800"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{language === 'en' ? 'Yes, Delete' : 'হ্যাঁ, মুছে ফেলুন'}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
            
          </main>

        </div>
        {/* Persistent global footer */}
        <footer className="bg-[#EFECE1] text-[#0F213E] border-t border-[#E0DAC8] px-6 pt-5 pb-24 lg:pb-6 text-xs mt-auto font-medium">
          <div className="max-w-[1280px] mx-auto flex flex-col md:flex-row justify-between items-center gap-4 text-center md:text-left leading-normal">
            <div className="space-y-1.5 w-full md:w-auto text-center md:text-left">
              <p className="font-extrabold text-[#0F213E] text-[13px] tracking-wide">
                {language === 'en' ? 'Digital Samity Accounts Ledger' : 'ডিজিটাল সমিতি হিসাব পোর্টাল'}
              </p>
              <p className="text-[10.5px] text-stone-600 font-medium leading-relaxed">
                <span className="font-bold text-stone-700">{language === 'en' ? 'Developer:' : 'ডেভেলপার:'}</span>{' '}
                <span className="font-extrabold text-[#0F213E]">MD. Tareq</span>{' '}
                <span className="text-stone-400 mx-1">|</span>{' '}
                {language === 'en' 
                  ? 'Pallisanchy Bank, Field Assistant, Rangunia Branch, Chattogram' 
                  : 'পল্লী সঞ্চয় ব্যাংক, ফিল্ড অ্যাসিস্ট্যান্ট, রাঙ্গুনিয়া শাখা, চট্টগ্রাম'}
              </p>
            </div>
          </div>
        </footer>

        {/* Mobile Sticky Bottom Navigation Dock (Core Tabs; Settings lives in top Menu Drawer) */}
        <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0F213E] text-white border-t border-[#C6933A]/50 shadow-2xl px-1 pt-1 pb-[calc(env(safe-area-inset-bottom)+0.25rem)] flex items-center justify-around">
          {menuItems.filter((item) => item.id !== 'settings' && (userRole === 'admin' || item.id !== 'data_manager')).map((item) => {
            const IconComp = item.icon;
            const isActive = activeTab === item.id;
            
            const mobileLabel = 
              item.id === 'dashboard' ? (language === 'en' ? 'Home' : 'হোম') :
              item.id === 'members' ? (language === 'en' ? 'Member' : 'সদস্য') :
              item.id === 'loans' ? (language === 'en' ? 'Loans' : 'ঋণ') :
              item.id === 'transactions' ? (language === 'en' ? 'Posting' : 'আয়-ব্যয়') :
              item.id === 'bank' ? (language === 'en' ? 'Bank' : 'ব্যাংক') :
              item.id === 'data_manager' ? (language === 'en' ? 'Data' : 'তথ্য এডিট') :
              (language === 'en' ? 'Report' : 'রিপোর্ট');

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setIsMobileMenuOpen(false);
                }}
                className={`flex flex-col items-center justify-center flex-1 min-h-[52px] py-1 px-0.5 rounded-xl transition-all outline-none border-none select-none active:scale-95 cursor-pointer ${
                  isActive ? 'bg-[#C6933A]/20 text-[#D8A24A] font-bold' : 'text-slate-300 hover:text-white'
                }`}
              >
                <IconComp className="h-4.5 w-4.5 mb-0.5 shrink-0" />
                <span className="text-[9.5px] font-bold tracking-tight leading-none select-none whitespace-nowrap">{mobileLabel}</span>
              </button>
            );
          })}
        </div>
        
        {/* Master Data Reset Double Confirmation Modal */}
        {resetModalOpen && (
          <div className="fixed inset-0 z-[200] overflow-y-auto flex items-center justify-center p-4 bg-stone-950/70 backdrop-blur-sm">
            <div className="bg-white rounded-3xl p-5 sm:p-6 max-w-md w-full max-h-[90dvh] overflow-y-auto border border-stone-200 shadow-2xl space-y-4 font-sans text-stone-900 animate-in zoom-in-95 duration-100">
              <div className="flex items-start gap-3">
                <div className="p-3 bg-red-100 text-red-600 rounded-full shrink-0">
                  <Trash2 className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-extrabold text-sm md:text-md text-red-600">
                    {resetType === 'factory' ? (language === 'en' ? 'Confirm Factory Reset?' : 'তথ্য ফ্যাক্টরি রিসেট নিশ্চিতকরণ?') : (language === 'en' ? 'Wipe Entire Database?' : 'ডাটাবেজ সম্পূর্ণ মুছে ফেলার নিশ্চিতকরণ?')}
                  </h3>
                  <p className="text-[11px] text-stone-500 font-medium leading-relaxed">
                    {resetType === 'factory' 
                      ? (language === 'en' ? 'This will restore the ledger to initial test sample records. All your custom entries added after initialization will be cleaned.' : 'এটি সমিতির খতিয়ানকে প্রারম্ভিক নমুনা বা প্রাথমিক অবস্থায় ফিরিয়ে নিয়ে যাবে। রিসেট দেওয়ার সাথে সাথে আপনার পরবর্তী সকল পোস্টিং মুছে যাবে।') 
                      : (language === 'en' ? 'This is a complete database wipe! All members, deposits, refunds, loans, incomes, and expenses will be permanently deleted (0 records).' : 'এটি একটি চূড়ান্ত অ্যাকশন! লাইভ সার্ভার এবং আপনার ব্রাউজার উভয় স্থান থেকেই সকল সদস্য, আমানত এবং সমস্ত ট্রানজেকশন আজীবনের জন্য মুছে শূন্য (০) হয়ে যাবে।')}
                  </p>
                </div>
              </div>

              <div className="bg-stone-50 p-3.5 rounded-2xl border border-stone-200">
                <span className="text-[10px] text-stone-600 font-bold block mb-2 text-center uppercase tracking-wider">
                  {language === 'en' ? 'To confirm, type "RESET" in the box below:' : 'নিশ্চিত করতে নিচে ইংরেজি বড় হাতের অক্ষরে "RESET" লিখুন:'}
                </span>
                <input
                  type="text"
                  placeholder="RESET"
                  value={resetConfirmText}
                  onChange={(e) => setResetConfirmText(e.target.value)}
                  className="w-full text-center p-3 font-black tracking-widest text-red-700 bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-600 text-sm font-mono placeholder:tracking-normal placeholder:font-sans placeholder:text-stone-300 uppercase"
                />
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setResetModalOpen(false);
                    setResetType(null);
                    setResetConfirmText('');
                  }}
                  className="flex-1 py-3 text-xs font-bold text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-xl transition cursor-pointer text-center active:scale-95"
                >
                  {language === 'en' ? 'Cancel' : 'বাতিল করুন'}
                </button>
                <button
                  type="button"
                  disabled={resetConfirmText.trim().toUpperCase() !== 'RESET'}
                  onClick={async () => {
                    const type = resetType;
                    setResetModalOpen(false);
                    setResetType(null);
                    setResetConfirmText('');
                    if (type === 'factory') {
                      await executeResetData();
                    } else if (type === 'wipe') {
                      await executeWipeAllCompletely();
                    }
                  }}
                  className={`flex-1 py-3 text-xs font-black text-white rounded-xl transition shadow-md flex items-center justify-center gap-1 cursor-pointer select-none ${
                    resetConfirmText.trim().toUpperCase() === 'RESET'
                      ? 'bg-red-600 hover:bg-red-700 active:scale-95 text-white'
                      : 'bg-stone-200 cursor-not-allowed text-stone-400 border border-stone-300'
                  }`}
                >
                  <Check className="h-4 w-4 shrink-0" />
                  <span>{language === 'en' ? 'Confirm Reset' : 'রিসেট সম্পন্ন করুন'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Editable Period Labels Modal (সময়কাল নাম ও বিবরণ সম্পাদনা) */}
        {isPeriodEditorOpen && (
          <div className="fixed inset-0 z-[200] overflow-y-auto flex items-center justify-center p-4 bg-[#091428]/70 backdrop-blur-sm">
            <div className="fixed inset-0" onClick={() => setIsPeriodEditorOpen(false)} />
            <div className="relative z-10 bg-white rounded-3xl p-5 sm:p-6 max-w-lg w-full max-h-[90dvh] overflow-y-auto border border-[#E2E7F0] shadow-2xl space-y-4 text-[#0F213E]">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-[#FDF8EC] border border-[#C6933A]/40 text-[#C6933A]">
                    <Calendar className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-extrabold text-[#0F213E]">
                      সময়কালের নাম ও বিবরণ সম্পাদনা
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      ১২ মার্চ আগে ও ১২ মার্চ পরে সহ আপনার পছন্দমতো নাম লিখুন
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsPeriodEditorOpen(false)}
                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSavePeriodLabels} className="space-y-4 text-xs font-semibold">
                {/* Prior Period (১২ মার্চ আগে) */}
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <span className="text-[11px] font-extrabold text-[#0F213E] block">
                    ১। প্রথম সময়কাল (১২ মার্চ আগে / পূর্বের হিসাব)
                  </span>
                  <div>
                    <label className="block text-[11px] text-slate-600 font-bold mb-1">
                      শিরোনাম ও নাম *
                    </label>
                    <input
                      type="text"
                      required
                      value={draftPeriodLabels.priorTitle}
                      onChange={(e) => setDraftPeriodLabels({ ...draftPeriodLabels, priorTitle: e.target.value })}
                      placeholder="যেমন: ১২ মার্চ আগে — আব্দুল করিম (পূর্বের হিসাব)"
                      className="w-full p-2.5 rounded-xl border border-slate-300 bg-white font-bold text-[#0F213E] focus:outline-none focus:ring-2 focus:ring-[#C6933A]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-slate-600 font-bold mb-1">
                        সংক্ষিপ্ত নাম (ব্যাজ/মোবাইল) *
                      </label>
                      <input
                        type="text"
                        required
                        value={draftPeriodLabels.priorShort}
                        onChange={(e) => setDraftPeriodLabels({ ...draftPeriodLabels, priorShort: e.target.value })}
                        placeholder="যেমন: ১২ মার্চ আগে"
                        className="w-full p-2 rounded-xl border border-slate-300 bg-white font-bold text-[#0F213E] focus:outline-none focus:ring-2 focus:ring-[#C6933A]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-600 font-bold mb-1">
                        উপ-বিবরণ (ঐচ্ছিক)
                      </label>
                      <input
                        type="text"
                        value={draftPeriodLabels.priorDesc}
                        onChange={(e) => setDraftPeriodLabels({ ...draftPeriodLabels, priorDesc: e.target.value })}
                        placeholder="যেমন: ১২ মার্চ ২০২৫ এর পূর্বের"
                        className="w-full p-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#C6933A]"
                      />
                    </div>
                  </div>
                </div>

                {/* Since 12 March Period (১২ মার্চ পরে) */}
                <div className="p-3.5 rounded-2xl bg-[#FDF8EC] border border-[#C6933A]/40 space-y-2.5">
                  <span className="text-[11px] font-extrabold text-[#0F213E] block">
                    ২। দ্বিতীয় সময়কাল (১২ মার্চ পরে / নতুন হিসাব)
                  </span>
                  <div>
                    <label className="block text-[11px] text-slate-600 font-bold mb-1">
                      শিরোনাম ও নাম *
                    </label>
                    <input
                      type="text"
                      required
                      value={draftPeriodLabels.sinceTitle}
                      onChange={(e) => setDraftPeriodLabels({ ...draftPeriodLabels, sinceTitle: e.target.value })}
                      placeholder="যেমন: ১২ মার্চ পরে — মোঃ তারেক (নতুন হিসাব)"
                      className="w-full p-2.5 rounded-xl border border-[#C6933A]/50 bg-white font-bold text-[#0F213E] focus:outline-none focus:ring-2 focus:ring-[#C6933A]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-slate-600 font-bold mb-1">
                        সংক্ষিপ্ত নাম (ব্যাজ/মোবাইল) *
                      </label>
                      <input
                        type="text"
                        required
                        value={draftPeriodLabels.sinceShort}
                        onChange={(e) => setDraftPeriodLabels({ ...draftPeriodLabels, sinceShort: e.target.value })}
                        placeholder="যেমন: ১২ মার্চ পরে"
                        className="w-full p-2 rounded-xl border border-[#C6933A]/50 bg-white font-bold text-[#0F213E] focus:outline-none focus:ring-2 focus:ring-[#C6933A]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-600 font-bold mb-1">
                        উপ-বিবরণ (ঐচ্ছিক)
                      </label>
                      <input
                        type="text"
                        value={draftPeriodLabels.sinceDesc}
                        onChange={(e) => setDraftPeriodLabels({ ...draftPeriodLabels, sinceDesc: e.target.value })}
                        placeholder="যেমন: ১২ মার্চ ২০২৫ পরবর্তী"
                        className="w-full p-2 rounded-xl border border-[#C6933A]/50 bg-white font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#C6933A]"
                      />
                    </div>
                  </div>
                </div>

                {/* Combined All Period */}
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                  <span className="text-[11px] font-extrabold text-[#0F213E] block">
                    ৩। যৌথ সময়কাল (সব সময় একত্রে)
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-slate-600 font-bold mb-1">পূর্ণ নাম *</label>
                      <input
                        type="text"
                        required
                        value={draftPeriodLabels.allTitle}
                        onChange={(e) => setDraftPeriodLabels({ ...draftPeriodLabels, allTitle: e.target.value })}
                        className="w-full p-2 rounded-xl border border-slate-300 bg-white font-bold text-[#0F213E] focus:outline-none focus:ring-2 focus:ring-[#C6933A]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-600 font-bold mb-1">সংক্ষিপ্ত নাম *</label>
                      <input
                        type="text"
                        required
                        value={draftPeriodLabels.allShort}
                        onChange={(e) => setDraftPeriodLabels({ ...draftPeriodLabels, allShort: e.target.value })}
                        className="w-full p-2 rounded-xl border border-slate-300 bg-white font-bold text-[#0F213E] focus:outline-none focus:ring-2 focus:ring-[#C6933A]"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={handleResetPeriodLabels}
                    className="py-2 px-3 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>ডিফল্ট নাম</span>
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsPeriodEditorOpen(false)}
                      className="py-2 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                    >
                      বাতিল
                    </button>
                    <button
                      type="submit"
                      disabled={isSavingPeriodLabels}
                      className="py-2 px-5 rounded-xl bg-[#0F213E] hover:bg-[#1A3561] text-white font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <Save className="h-4 w-4 text-[#D8A24A]" />
                      <span>{isSavingPeriodLabels ? 'সংরক্ষণ হচ্ছে...' : 'সংরক্ষণ করুন'}</span>
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}

    </div>
  );
}
