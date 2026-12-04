import React, { useMemo, useState } from 'react';
import {
  Database,
  Users,
  Wallet,
  Coins,
  ArrowUpRight,
  ArrowDownRight,
  Building2,
  Search,
  Plus,
  Edit,
  Trash2,
  Check,
  X,
  Save,
  Download,
  RefreshCw,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  Calendar,
  ArrowUpDown
} from 'lucide-react';
import * as XLSX from 'xlsx';
import {
  Member,
  DepositTransaction,
  LoanTransaction,
  IncomeTransaction,
  ExpenseTransaction,
  BankTransaction,
  BANK_NAMES,
  PeriodType,
  PeriodLabelsConfig
} from '../types';
import { formatBengaliCurrency, toBanglaNumber, getDigitalIdForMember, getPeriodLabels } from '../utils';

export type DataModuleCategory =
  | 'members'
  | 'deposits'
  | 'loans'
  | 'incomes'
  | 'expenses'
  | 'bank';

interface DataManagerProps {
  members: Member[];
  deposits: DepositTransaction[];
  loans: LoanTransaction[];
  incomes: IncomeTransaction[];
  expenses: ExpenseTransaction[];
  bankTransactions: BankTransaction[];
  selectedPeriod: 'all' | PeriodType;
  periodLabels?: PeriodLabelsConfig;
  userRole: 'admin' | 'member' | null;
  language: 'bn' | 'en';
  onAddMember: (member: Member) => Promise<void>;
  onUpdateMember: (member: Member) => Promise<void>;
  onDeleteMember: (id: string) => Promise<void>;
  onAddDeposit: (deposit: Omit<DepositTransaction, 'id'>) => Promise<void>;
  onUpdateDeposit: (id: string, updatedData: Partial<DepositTransaction>) => Promise<void>;
  onDeleteDeposit: (id: string) => Promise<void>;
  onAddLoan: (loan: Omit<LoanTransaction, 'id'>) => Promise<void>;
  onUpdateLoan: (id: string, updatedData: Partial<LoanTransaction>) => Promise<void>;
  onDeleteLoan: (id: string) => Promise<void>;
  onAddIncome: (income: Omit<IncomeTransaction, 'id'>) => Promise<void>;
  onUpdateIncome: (id: string, updatedData: Partial<IncomeTransaction>) => Promise<void>;
  onDeleteIncome: (id: string) => Promise<void>;
  onAddExpense: (expense: Omit<ExpenseTransaction, 'id'>) => Promise<void>;
  onUpdateExpense: (id: string, updatedData: Partial<ExpenseTransaction>) => Promise<void>;
  onDeleteExpense: (id: string) => Promise<void>;
  onAddBankTransaction: (tx: Omit<BankTransaction, 'id'>) => Promise<void>;
  onUpdateBankTransaction: (id: string, updatedData: Partial<BankTransaction>) => Promise<void>;
  onDeleteBankTransaction: (id: string) => Promise<void>;
  onOpenBackupSettings?: () => void;
}

const cleanDigits = (val: string) => {
  const banglaDigits: Record<string, string> = {
    '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4',
    '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9'
  };
  return val
    .replace(/[০-৯]/g, (m) => banglaDigits[m] || m)
    .replace(/[^0-9.]/g, '');
};

export default function DataManager({
  members,
  deposits,
  loans,
  incomes,
  expenses,
  bankTransactions,
  selectedPeriod,
  periodLabels,
  userRole,
  language,
  onAddMember,
  onUpdateMember,
  onDeleteMember,
  onAddDeposit,
  onUpdateDeposit,
  onDeleteDeposit,
  onAddLoan,
  onUpdateLoan,
  onDeleteLoan,
  onAddIncome,
  onUpdateIncome,
  onDeleteIncome,
  onAddExpense,
  onUpdateExpense,
  onDeleteExpense,
  onAddBankTransaction,
  onUpdateBankTransaction,
  onDeleteBankTransaction,
  onOpenBackupSettings
}: DataManagerProps) {
  const activePeriodLabels = periodLabels || getPeriodLabels();
  const [activeCategory, setActiveCategory] = useState<DataModuleCategory>('members');
  const [searchQuery, setSearchQuery] = useState('');
  const [localPeriodFilter, setLocalPeriodFilter] = useState<'all' | PeriodType>(selectedPeriod);
  const [sortOrder, setSortOrder] = useState<'date_desc' | 'date_asc' | 'amount_desc' | 'name_asc'>('date_desc');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  // Add / Edit / Delete Modals
  const [modalMode, setModalMode] = useState<'add' | 'edit' | null>(null);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [deleteTarget, setDeleteTarget] = useState<{ ids: string[]; label: string; category: DataModuleCategory } | null>(null);

  const isAdmin = userRole === 'admin';
  const todayStr = new Date().toISOString().split('T')[0];

  const notify = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4000);
  };

  const memberNameMap = useMemo(
    () => new Map(members.map((m) => [m.id, m.name])),
    [members]
  );

  // Data Integrity Health Diagnostics
  const healthIssues = useMemo(() => {
    const incomeIdSet = new Set(incomes.map((i) => i.id));
    const memberIdSet = new Set(members.map((m) => m.id));

    const unsyncedBankProfits = bankTransactions.filter(
      (b) => b.type === 'profit' && !incomeIdSet.has(`inc-${b.id}`)
    );
    const orphanDeposits = deposits.filter((d) => !memberIdSet.has(d.memberId));
    const orphanLoans = loans.filter((l) => l.memberId && !memberIdSet.has(l.memberId));

    return {
      unsyncedBankProfits,
      orphanDeposits,
      orphanLoans,
      totalCount: unsyncedBankProfits.length + orphanDeposits.length + orphanLoans.length
    };
  }, [members, deposits, loans, incomes, bankTransactions]);

  const handleAutoSyncIssues = async () => {
    if (!isAdmin || healthIssues.unsyncedBankProfits.length === 0) return;
    setIsBusy(true);
    try {
      const count = healthIssues.unsyncedBankProfits.length;
      for (const b of healthIssues.unsyncedBankProfits) {
        await onUpdateBankTransaction(b.id, { type: 'profit' });
      }
      notify('success', `${toBanglaNumber(count)} টি ব্যাংক লভ্যাংশ আয়-ব্যয় খতিয়ানের সাথে সিঙ্ক করা হয়েছে!`);
    } catch (err) {
      console.error(err);
      notify('error', 'তথ্য সিঙ্ক করতে সমস্যা হয়েছে।');
    } finally {
      setIsBusy(false);
    }
  };

  const categories = [
    { id: 'members' as const, label: 'সদস্য খতিয়ান', count: members.length, icon: Users },
    { id: 'deposits' as const, label: 'সঞ্চয় জমা ও ফেরত', count: deposits.length, icon: Wallet },
    { id: 'loans' as const, label: 'এককালীন ঋণ', count: loans.length, icon: Coins },
    { id: 'incomes' as const, label: 'আয় পোস্টিং', count: incomes.length, icon: ArrowUpRight },
    { id: 'expenses' as const, label: 'ব্যয় ভাউচার', count: expenses.length, icon: ArrowDownRight },
    { id: 'bank' as const, label: 'ব্যাংক লেনদেন', count: bankTransactions.length, icon: Building2 }
  ];

  // Filtered & sorted rows for the currently active category
  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matchPeriod = (p?: PeriodType) =>
      localPeriodFilter === 'all' || !p || p === localPeriodFilter;

    let rows: any[] = [];
    if (activeCategory === 'members') {
      rows = members.filter((m) =>
        (m.name || '').toLowerCase().includes(q) ||
        (m.id || '').toLowerCase().includes(q) ||
        (m.mobile || '').toLowerCase().includes(q) ||
        (m.address || '').toLowerCase().includes(q)
      );
    } else if (activeCategory === 'deposits') {
      rows = deposits.filter((d) => {
        if (!matchPeriod(d.period)) return false;
        const mName = (memberNameMap.get(d.memberId) || '').toLowerCase();
        return (
          mName.includes(q) ||
          (d.memberId || '').toLowerCase().includes(q) ||
          (d.note || '').toLowerCase().includes(q) ||
          (d.date || '').includes(q) ||
          String(d.amount).includes(q)
        );
      });
    } else if (activeCategory === 'loans') {
      rows = loans.filter((l) => {
        if (!matchPeriod(l.period)) return false;
        const mName = (l.memberId ? memberNameMap.get(l.memberId) : '') || '';
        return (
          (l.borrowerName || '').toLowerCase().includes(q) ||
          mName.toLowerCase().includes(q) ||
          (l.note || '').toLowerCase().includes(q) ||
          (l.date || '').includes(q) ||
          String(l.amount).includes(q)
        );
      });
    } else if (activeCategory === 'incomes') {
      rows = incomes.filter((i) => {
        if (!matchPeriod(i.period)) return false;
        return (
          (i.category || '').toLowerCase().includes(q) ||
          (i.note || '').toLowerCase().includes(q) ||
          (i.date || '').includes(q) ||
          String(i.amount).includes(q)
        );
      });
    } else if (activeCategory === 'expenses') {
      rows = expenses.filter((e) => {
        if (!matchPeriod(e.period)) return false;
        return (
          (e.category || '').toLowerCase().includes(q) ||
          (e.note || '').toLowerCase().includes(q) ||
          (e.date || '').includes(q) ||
          String(e.amount).includes(q)
        );
      });
    } else if (activeCategory === 'bank') {
      rows = bankTransactions.filter((b) => {
        if (!matchPeriod(b.period)) return false;
        return (
          (b.bankName || '').toLowerCase().includes(q) ||
          (b.note || '').toLowerCase().includes(q) ||
          (b.date || '').includes(q) ||
          String(b.amount).includes(q)
        );
      });
    }

    return rows.slice().sort((a, b) => {
      if (activeCategory === 'members') {
        if (sortOrder === 'name_asc') return (a.name || '').localeCompare(b.name || '', 'bn');
        if (sortOrder === 'date_desc') return (b.createdAt || '').localeCompare(a.createdAt || '');
        if (sortOrder === 'date_asc') return (a.createdAt || '').localeCompare(b.createdAt || '');
        return (a.id || '').localeCompare(b.id || '', 'bn');
      }
      if (sortOrder === 'amount_desc') return (Number(b.amount) || 0) - (Number(a.amount) || 0);
      if (sortOrder === 'date_asc') return (a.date || '').localeCompare(b.date || '');
      if (sortOrder === 'name_asc') {
        const nameA = a.borrowerName || a.category || a.bankName || memberNameMap.get(a.memberId) || '';
        const nameB = b.borrowerName || b.category || b.bankName || memberNameMap.get(b.memberId) || '';
        return nameA.localeCompare(nameB, 'bn');
      }
      return (b.date || '').localeCompare(a.date || '');
    });
  }, [
    activeCategory,
    members,
    deposits,
    loans,
    incomes,
    expenses,
    bankTransactions,
    searchQuery,
    localPeriodFilter,
    sortOrder,
    memberNameMap
  ]);

  const handleCategorySwitch = (cat: DataModuleCategory) => {
    setActiveCategory(cat);
    setSelectedIds([]);
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredRecords.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredRecords.map((r) => r.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  // Open Create Modal with clean defaults per category
  const openAddModal = () => {
    if (activeCategory === 'members') {
      const nextNum = members.length + 101;
      setFormData({
        id: String(nextNum),
        name: '',
        mobile: '',
        address: 'সোনারগাঁও, ধামাইর হাট',
        createdAt: todayStr,
        password: ''
      });
    } else if (activeCategory === 'deposits') {
      setFormData({
        memberId: members[0]?.id || '',
        type: 'deposit',
        amount: '',
        date: todayStr,
        period: localPeriodFilter === 'prior' ? 'prior' : 'since_12_march',
        note: ''
      });
    } else if (activeCategory === 'loans') {
      setFormData({
        memberId: members[0]?.id || '',
        borrowerName: members[0]?.name || '',
        type: 'give',
        amount: '',
        date: todayStr,
        period: localPeriodFilter === 'prior' ? 'prior' : 'since_12_march',
        note: ''
      });
    } else if (activeCategory === 'incomes') {
      setFormData({
        category: '',
        amount: '',
        date: todayStr,
        period: localPeriodFilter === 'prior' ? 'prior' : 'since_12_march',
        note: ''
      });
    } else if (activeCategory === 'expenses') {
      setFormData({
        category: '',
        amount: '',
        date: todayStr,
        period: localPeriodFilter === 'prior' ? 'prior' : 'since_12_march',
        note: ''
      });
    } else if (activeCategory === 'bank') {
      setFormData({
        bankName: BANK_NAMES[0],
        type: 'deposit',
        amount: '',
        date: todayStr,
        period: localPeriodFilter === 'prior' ? 'prior' : 'since_12_march',
        note: ''
      });
    }
    setModalMode('add');
  };

  const openEditModal = (record: any) => {
    setFormData({ ...record, amount: record.amount !== undefined ? String(record.amount) : '' });
    setModalMode('edit');
  };

  // Save Add / Edit with strict Firestore rules payload sanitization
  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setIsBusy(true);
    try {
      if (activeCategory === 'members') {
        const cleanId = String(formData.id || '').trim();
        const cleanName = String(formData.name || '').trim().slice(0, 200);
        const cleanMobile = String(formData.mobile || '').trim().slice(0, 30);
        const cleanAddress = (String(formData.address || '').trim() || 'সোনারগাঁও, ধামাইর হাট').slice(0, 500);
        const cleanDate = String(formData.createdAt || todayStr).slice(0, 50);

        if (!cleanId || !cleanName || !cleanMobile) {
          notify('error', 'সদস্য আইডি, নাম ও মোবাইল নম্বর বাধ্যতামূলক।');
          setIsBusy(false);
          return;
        }
        if (modalMode === 'add' && members.some((m) => m.id === cleanId)) {
          notify('error', 'এই সদস্য আইডিটি আগে থেকেই বিদ্যমান! ভিন্ন আইডি দিন।');
          setIsBusy(false);
          return;
        }

        const payload: Member = {
          id: cleanId,
          name: cleanName,
          mobile: cleanMobile,
          address: cleanAddress,
          createdAt: cleanDate,
          ...(formData.avatarUrl ? { avatarUrl: formData.avatarUrl } : { avatarUrl: 'g-navy' }),
          ...(String(formData.password || '').trim() ? { password: String(formData.password).trim() } : {})
        };

        if (modalMode === 'add') {
          await onAddMember(payload);
          notify('success', 'নতুন সদস্য সফলভাবে যোগ করা হয়েছে!');
        } else {
          await onUpdateMember(payload);
          notify('success', 'সদস্যের তথ্য সফলভাবে আপডেট করা হয়েছে!');
        }
      } else if (activeCategory === 'deposits') {
        const amt = parseFloat(cleanDigits(String(formData.amount || '0')));
        if (!formData.memberId || isNaN(amt) || amt <= 0) {
          notify('error', 'সদস্য নির্বাচন এবং সঠিক টাকার অঙ্ক প্রদান করুন।');
          setIsBusy(false);
          return;
        }
        const safeNote = (String(formData.note || '').trim() || (formData.type === 'deposit' ? 'সঞ্চয় জমা' : 'সঞ্চয় ফেরত')).slice(0, 500);
        const payload = {
          memberId: String(formData.memberId),
          type: (formData.type === 'return' ? 'return' : 'deposit') as 'deposit' | 'return',
          amount: amt,
          date: String(formData.date || todayStr).slice(0, 50),
          period: (formData.period === 'prior' ? 'prior' : 'since_12_march') as PeriodType,
          note: safeNote
        };
        if (modalMode === 'add') {
          await onAddDeposit(payload);
          notify('success', 'নতুন সঞ্চয় লেনদেন সফলভাবে যোগ করা হয়েছে!');
        } else {
          await onUpdateDeposit(formData.id, payload);
          notify('success', 'সঞ্চয়ের তথ্য সফলভাবে আপডেট হয়েছে!');
        }
      } else if (activeCategory === 'loans') {
        const amt = parseFloat(cleanDigits(String(formData.amount || '0')));
        const selectedMem = formData.memberId ? members.find((m) => m.id === formData.memberId) : null;
        const borrowerName = (selectedMem ? selectedMem.name : String(formData.borrowerName || '').trim()).slice(0, 200);
        if (!borrowerName || isNaN(amt) || amt <= 0) {
          notify('error', 'ঋণগ্রহীতার নাম এবং সঠিক টাকার অঙ্ক প্রদান করুন।');
          setIsBusy(false);
          return;
        }
        const safeNote = (String(formData.note || '').trim() || (formData.type === 'give' ? 'এককালীন ঋণ প্রদান' : 'এককালীন ঋণ ফেরত')).slice(0, 500);
        const payload: Omit<LoanTransaction, 'id'> = {
          borrowerName,
          ...(formData.memberId ? { memberId: String(formData.memberId) } : {}),
          type: (formData.type === 'receive' ? 'receive' : 'give') as 'give' | 'receive',
          amount: amt,
          date: String(formData.date || todayStr).slice(0, 50),
          period: (formData.period === 'prior' ? 'prior' : 'since_12_march') as PeriodType,
          note: safeNote
        };
        if (modalMode === 'add') {
          await onAddLoan(payload);
          notify('success', 'এককালীন ঋণের তথ্য সফলভাবে যোগ হয়েছে!');
        } else {
          await onUpdateLoan(formData.id, payload);
          notify('success', 'এককালীন ঋণের তথ্য সফলভাবে আপডেট হয়েছে!');
        }
      } else if (activeCategory === 'incomes') {
        const amt = parseFloat(cleanDigits(String(formData.amount || '0')));
        const category = String(formData.category || '').trim().slice(0, 200);
        if (!category || isNaN(amt) || amt <= 0) {
          notify('error', 'আয়ের খাত এবং সঠিক টাকার অঙ্ক প্রদান করুন।');
          setIsBusy(false);
          return;
        }
        const safeNote = (String(formData.note || '').trim() || 'সাধারণ আয় পোস্টিং').slice(0, 500);
        const payload = {
          category,
          amount: amt,
          date: String(formData.date || todayStr).slice(0, 50),
          period: (formData.period === 'prior' ? 'prior' : 'since_12_march') as PeriodType,
          note: safeNote
        };
        if (modalMode === 'add') {
          await onAddIncome(payload);
          notify('success', 'নতুন আয় ভাউচার সফলভাবে যোগ হয়েছে!');
        } else {
          await onUpdateIncome(formData.id, payload);
          notify('success', 'আয়ের তথ্য সফলভাবে আপডেট হয়েছে!');
        }
      } else if (activeCategory === 'expenses') {
        const amt = parseFloat(cleanDigits(String(formData.amount || '0')));
        const category = String(formData.category || '').trim().slice(0, 200);
        if (!category || isNaN(amt) || amt <= 0) {
          notify('error', 'ব্যয়ের খাত এবং সঠিক টাকার অঙ্ক প্রদান করুন।');
          setIsBusy(false);
          return;
        }
        const safeNote = (String(formData.note || '').trim() || 'সাধারণ ব্যয় ভাউচার').slice(0, 500);
        const payload = {
          category,
          amount: amt,
          date: String(formData.date || todayStr).slice(0, 50),
          period: (formData.period === 'prior' ? 'prior' : 'since_12_march') as PeriodType,
          note: safeNote
        };
        if (modalMode === 'add') {
          await onAddExpense(payload);
          notify('success', 'নতুন ব্যয় ভাউচার সফলভাবে যোগ হয়েছে!');
        } else {
          await onUpdateExpense(formData.id, payload);
          notify('success', 'ব্যয়ের তথ্য সফলভাবে আপডেট হয়েছে!');
        }
      } else if (activeCategory === 'bank') {
        const amt = parseFloat(cleanDigits(String(formData.amount || '0')));
        const bankName = String(formData.bankName || '').trim().slice(0, 200);
        if (!bankName || isNaN(amt) || amt <= 0) {
          notify('error', 'ব্যাংকের নাম এবং সঠিক টাকার অঙ্ক প্রদান করুন।');
          setIsBusy(false);
          return;
        }
        const txType = (formData.type === 'withdraw' ? 'withdraw' : formData.type === 'profit' ? 'profit' : 'deposit') as 'deposit' | 'withdraw' | 'profit';
        const safeNote = (
          String(formData.note || '').trim() ||
          (txType === 'deposit' ? 'ব্যাংক জমা' : txType === 'profit' ? 'ব্যাংক প্রদত্ত লভ্যাংশ' : 'ব্যাংক উত্তোলন')
        ).slice(0, 500);
        const payload = {
          bankName,
          type: txType,
          amount: amt,
          date: String(formData.date || todayStr).slice(0, 50),
          period: (formData.period === 'prior' ? 'prior' : 'since_12_march') as PeriodType,
          note: safeNote
        };
        if (modalMode === 'add') {
          await onAddBankTransaction(payload);
          notify('success', 'ব্যাংক লেনদেন সফলভাবে যোগ হয়েছে!');
        } else {
          await onUpdateBankTransaction(formData.id, payload);
          notify('success', 'ব্যাংক লেনদেন সফলভাবে আপডেট হয়েছে!');
        }
      }
      setModalMode(null);
    } catch (err) {
      console.error(err);
      notify('error', 'তথ্য সংরক্ষণে ত্রুটি হয়েছে। অনুগ্রহ করে পুনরায় চেষ্টা করুন।');
    } finally {
      setIsBusy(false);
    }
  };

  // Single or Bulk Deletion
  const handleExecuteDelete = async () => {
    if (!deleteTarget || !isAdmin) return;
    setIsBusy(true);
    try {
      for (const id of deleteTarget.ids) {
        if (deleteTarget.category === 'members') {
          await onDeleteMember(id);
        } else if (deleteTarget.category === 'deposits') {
          await onDeleteDeposit(id);
        } else if (deleteTarget.category === 'loans') {
          await onDeleteLoan(id);
        } else if (deleteTarget.category === 'incomes') {
          await onDeleteIncome(id);
        } else if (deleteTarget.category === 'expenses') {
          await onDeleteExpense(id);
        } else if (deleteTarget.category === 'bank') {
          await onDeleteBankTransaction(id);
        }
      }
      notify('success', `${toBanglaNumber(deleteTarget.ids.length)} টি রেকর্ড সফলভাবে মুছে ফেলা হয়েছে!`);
      setSelectedIds((prev) => prev.filter((id) => !deleteTarget.ids.includes(id)));
      setDeleteTarget(null);
    } catch (err) {
      console.error(err);
      notify('error', 'তথ্য মুছে ফেলতে ত্রুটি হয়েছে।');
    } finally {
      setIsBusy(false);
    }
  };

  // Bulk Period Update
  const handleBulkPeriodChange = async (newPeriod: PeriodType) => {
    if (!isAdmin || selectedIds.length === 0 || activeCategory === 'members') return;
    setIsBusy(true);
    try {
      for (const id of selectedIds) {
        if (activeCategory === 'deposits') {
          await onUpdateDeposit(id, { period: newPeriod });
        } else if (activeCategory === 'loans') {
          await onUpdateLoan(id, { period: newPeriod });
        } else if (activeCategory === 'incomes') {
          await onUpdateIncome(id, { period: newPeriod });
        } else if (activeCategory === 'expenses') {
          await onUpdateExpense(id, { period: newPeriod });
        } else if (activeCategory === 'bank') {
          await onUpdateBankTransaction(id, { period: newPeriod });
        }
      }
      notify(
        'success',
        `${toBanglaNumber(selectedIds.length)} টি রেকর্ডের সময়কাল '${newPeriod === 'prior' ? activePeriodLabels.priorShort : activePeriodLabels.sinceShort}' হিসেবে আপডেট হয়েছে!`
      );
      setSelectedIds([]);
    } catch (err) {
      console.error(err);
      notify('error', 'বাল্ক আপডেটে সমস্যা হয়েছে।');
    } finally {
      setIsBusy(false);
    }
  };

  // Export Active Module to Excel
  const handleExportModuleExcel = () => {
    try {
      const sheetRows = filteredRecords.map((item) => {
        if (activeCategory === 'members') {
          return {
            'সদস্য আইডি': item.id,
            'ডিজিটাল আইডি': getDigitalIdForMember(item),
            'নাম': item.name,
            'মোবাইল': item.mobile,
            'ঠিকানা': item.address,
            'নিবন্ধন তারিখ': item.createdAt
          };
        }
        if (activeCategory === 'deposits') {
          return {
            'তারিখ': item.date,
            'সদস্য': memberNameMap.get(item.memberId) || item.memberId,
            'ধরন': item.type === 'deposit' ? 'সঞ্চয় জমা' : 'সঞ্চয় ফেরত',
            'পরিমাণ': item.amount,
            'সময়কাল': item.period === 'prior' ? activePeriodLabels.priorShort : activePeriodLabels.sinceShort,
            'মন্তব্য': item.note
          };
        }
        if (activeCategory === 'loans') {
          return {
            'তারিখ': item.date,
            'ঋণগ্রহীতা': item.borrowerName,
            'ধরন': item.type === 'give' ? 'এককালীন ঋণ প্রদান' : 'ঋণ ফেরত',
            'পরিমাণ': item.amount,
            'সময়কাল': item.period === 'prior' ? activePeriodLabels.priorShort : activePeriodLabels.sinceShort,
            'মন্তব্য': item.note
          };
        }
        if (activeCategory === 'incomes' || activeCategory === 'expenses') {
          return {
            'তারিখ': item.date,
            'খাত': item.category,
            'পরিমাণ': item.amount,
            'সময়কাল': item.period === 'prior' ? activePeriodLabels.priorShort : activePeriodLabels.sinceShort,
            'মন্তব্য': item.note
          };
        }
        return {
          'তারিখ': item.date,
          'ব্যাংক': item.bankName,
          'ধরন': item.type === 'deposit' ? 'জমা' : item.type === 'profit' ? 'লভ্যাংশ' : 'উত্তোলন',
          'পরিমাণ': item.amount,
          'সময়কাল': item.period === 'prior' ? activePeriodLabels.priorShort : activePeriodLabels.sinceShort,
          'মন্তব্য': item.note
        };
      });

      const ws = XLSX.utils.json_to_sheet(sheetRows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, activeCategory);
      XLSX.writeFile(wb, `samity_${activeCategory}_${todayStr}.xlsx`);
      notify('success', 'এক্সেল ফাইল সফলভাবে ডাউনলোড হয়েছে!');
    } catch (err) {
      console.error(err);
      notify('error', 'এক্সেল এক্সপোর্ট করা যায়নি।');
    }
  };

  if (!isAdmin) {
    return (
      <div className="bg-white rounded-2xl border border-[#E2E7F0] p-8 text-center max-w-lg mx-auto space-y-3 shadow-xs">
        <ShieldAlert className="h-10 w-10 text-[#C6933A] mx-auto" />
        <h2 className="text-base font-extrabold text-[#0F213E]">অ্যাডমিন অনুমতি প্রয়োজন</h2>
        <p className="text-xs text-slate-600 leading-relaxed">
          সমিতির সকল মেনুর তথ্য যোগ, সম্পাদনা ও ডিলিট করার এই কেন্দ্রীয় নিয়ন্ত্রণ মেনুটি শুধুমাত্র অ্যাডমিন অ্যাকাউন্টের জন্য সংরক্ষিত।
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* Header Banner */}
      <div className="bg-[#0F213E] text-white rounded-2xl p-5 sm:p-6 shadow-md border border-[#1E355A] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base sm:text-xl font-black text-white flex items-center gap-2">
            <Database className="h-5 w-5 sm:h-6 sm:w-6 text-[#D8A24A] shrink-0" />
            <span>{language === 'en' ? 'Master Data Editor & All-Menu Control' : 'সকল তথ্য ব্যবস্থাপনা (এডিট, আপডেট ও ডিলিট)'}</span>
          </h2>
          <p className="text-xs text-slate-300 font-medium leading-relaxed">
            এক জায়গা থেকেই সদস্য, সঞ্চয়, এককালীন ঋণ, আয়-ব্যয় ও ব্যাংক লেনদেন যুক্ত, সংশোধন, বাল্ক আপডেট ও ডিলিট করুন।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportModuleExcel}
            className="py-2 px-3.5 rounded-xl bg-[#162C4E] hover:bg-[#1E3963] border border-[#2B4670] text-slate-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-[#D8A24A]" />
            <span>এক্সেল ডাউনলোড</span>
          </button>

          {onOpenBackupSettings && (
            <button
              type="button"
              onClick={onOpenBackupSettings}
              className="py-2 px-3.5 rounded-xl bg-[#162C4E] hover:bg-[#1E3963] border border-[#2B4670] text-slate-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5 text-[#D8A24A]" />
              <span>ব্যাকআপ / রিসেট</span>
            </button>
          )}

          <button
            type="button"
            onClick={openAddModal}
            className="py-2 px-4 rounded-xl bg-[#C6933A] hover:bg-[#B3812D] text-[#0F213E] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shadow-sm transition whitespace-nowrap"
          >
            <Plus className="h-4 w-4 stroke-[2.75]" />
            <span>নতুন তথ্য যোগ করুন</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`rounded-xl px-4 py-3 text-xs font-bold border flex items-center justify-between gap-2 shadow-xs ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <span className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-red-600 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </span>
          <button type="button" onClick={() => setFeedback(null)} className="p-1 cursor-pointer">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Data Integrity / Sync Check Alert */}
      {healthIssues.totalCount > 0 && (
        <div className="bg-[#FDF8EC] border border-[#C6933A]/50 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1 text-xs">
            <p className="font-extrabold text-[#0F213E] flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 text-[#C6933A]" />
              <span>তথ্য অসঙ্গতি পরীক্ষা: {toBanglaNumber(healthIssues.totalCount)} টি বিষয় পাওয়া গেছে</span>
            </p>
            <p className="text-[11px] text-slate-600 font-medium">
              {healthIssues.unsyncedBankProfits.length > 0 &&
                `ব্যাংক লভ্যাংশ খাতে ${toBanglaNumber(healthIssues.unsyncedBankProfits.length)} টি এন্ট্রি আয়-ব্যয় খতিয়ানের সাথে সিঙ্ক করা নেই। `}
              {healthIssues.orphanDeposits.length > 0 &&
                `${toBanglaNumber(healthIssues.orphanDeposits.length)} টি সঞ্চয় এন্ট্রির সদস্য পাওয়া যায়নি। `}
              {healthIssues.orphanLoans.length > 0 &&
                `${toBanglaNumber(healthIssues.orphanLoans.length)} টি ঋণ এন্ট্রির সদস্য পাওয়া যায়নি।`}
            </p>
          </div>
          {healthIssues.unsyncedBankProfits.length > 0 && (
            <button
              type="button"
              disabled={isBusy}
              onClick={handleAutoSyncIssues}
              className="py-2 px-4 rounded-xl bg-[#0F213E] hover:bg-[#1A3561] text-white text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-[#D8A24A] ${isBusy ? 'animate-spin' : ''}`} />
              <span>১-ক্লিকে সিঙ্ক করুন</span>
            </button>
          )}
        </div>
      )}

      {/* Horizontally Scrollable Module Tabs */}
      <div className="bg-white rounded-2xl p-2 border border-[#E2E7F0] shadow-xs">
        <div className="flex items-center gap-1.5 overflow-x-auto flex-nowrap no-scrollbar">
          {categories.map((cat) => {
            const IconComp = cat.icon;
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategorySwitch(cat.id)}
                className={`py-2.5 px-3.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition cursor-pointer ${
                  active
                    ? 'bg-[#0F213E] text-white shadow-sm'
                    : 'text-slate-600 hover:bg-[#F7F5EE] hover:text-[#0F213E]'
                }`}
              >
                <IconComp className={`h-3.5 w-3.5 ${active ? 'text-[#D8A24A]' : 'text-[#C6933A]'}`} />
                <span>{cat.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-md font-sans ${
                    active ? 'bg-[#C6933A] text-[#0F213E]' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {toBanglaNumber(cat.count)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Ledger Card: Search, Filter, Sort, Bulk Actions & Data Grid */}
      <div className="bg-white rounded-2xl border border-[#E2E7F0] shadow-xs p-4 sm:p-5 space-y-4">
        {/* Filter Toolbar */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="নাম, আইডি, খাত, তারিখ বা টাকার পরিমাণ দিয়ে খুঁজুন..."
              className="w-full text-xs pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0F213E] bg-white font-semibold"
            />
          </div>

          <div className="md:col-span-4 flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[#C6933A] shrink-0" />
            <select
              value={localPeriodFilter}
              onChange={(e) => setLocalPeriodFilter(e.target.value as any)}
              disabled={activeCategory === 'members'}
              className="w-full text-xs py-2.5 px-3 rounded-xl border border-slate-300 bg-white font-bold text-[#0F213E] focus:outline-none focus:ring-2 focus:ring-[#0F213E] disabled:opacity-50"
            >
              <option value="all">{activePeriodLabels.allTitle}</option>
              <option value="prior">{activePeriodLabels.priorTitle}</option>
              <option value="since_12_march">{activePeriodLabels.sinceTitle}</option>
            </select>
          </div>

          <div className="md:col-span-3 flex items-center gap-2">
            <ArrowUpDown className="h-4 w-4 text-[#C6933A] shrink-0" />
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as any)}
              className="w-full text-xs py-2.5 px-3 rounded-xl border border-slate-300 bg-white font-bold text-[#0F213E] focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
            >
              <option value="date_desc">তারিখ (নতুন আগে)</option>
              <option value="date_asc">তারিখ (পুরাতন আগে)</option>
              <option value="amount_desc">টাকার অঙ্ক (বেশি আগে)</option>
              <option value="name_asc">নাম / খাত (ক্রম)</option>
            </select>
          </div>
        </div>

        {/* Bulk Actions Bar when rows selected */}
        {selectedIds.length > 0 && (
          <div className="bg-[#0F213E] text-white rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold">
              <Check className="h-4 w-4 text-[#D8A24A]" />
              <span>{toBanglaNumber(selectedIds.length)} টি তথ্য নির্বাচিত হয়েছে</span>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="text-[11px] text-slate-300 underline ml-2 cursor-pointer"
              >
                বাতিল
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeCategory !== 'members' && (
                <>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleBulkPeriodChange('prior')}
                    className="py-1.5 px-3 rounded-lg bg-[#162C4E] hover:bg-[#1E3963] border border-[#2B4670] text-[11px] font-bold cursor-pointer"
                  >
                    {activePeriodLabels.priorShort}-এ নিন
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleBulkPeriodChange('since_12_march')}
                    className="py-1.5 px-3 rounded-lg bg-[#162C4E] hover:bg-[#1E3963] border border-[#2B4670] text-[11px] font-bold cursor-pointer"
                  >
                    {activePeriodLabels.sinceShort}-এ নিন
                  </button>
                </>
              )}
              <button
                type="button"
                disabled={isBusy}
                onClick={() =>
                  setDeleteTarget({
                    ids: selectedIds,
                    label: `${toBanglaNumber(selectedIds.length)} টি নির্বাচিত রেকর্ড`,
                    category: activeCategory
                  })
                }
                className="py-1.5 px-3 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>সব ডিলিট করুন</span>
              </button>
            </div>
          </div>
        )}

        {/* Mobile Cards List (< md) */}
        <div className="md:hidden space-y-2.5">
          {filteredRecords.length > 0 && (
            <div className="flex items-center justify-between px-1 pb-1 text-xs font-bold text-slate-500">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedIds.length === filteredRecords.length && filteredRecords.length > 0}
                  onChange={toggleSelectAll}
                  className="h-4 w-4 accent-[#0F213E]"
                />
                <span>সবগুলো নির্বাচন ({toBanglaNumber(filteredRecords.length)} টি)</span>
              </label>
            </div>
          )}

          {filteredRecords.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400 italic border border-dashed border-slate-200 rounded-xl">
              খোঁজকৃত কোনো তথ্য পাওয়া যায়নি।
            </div>
          ) : (
            filteredRecords.map((item) => {
              const checked = selectedIds.includes(item.id);
              const title =
                activeCategory === 'members'
                  ? item.name
                  : activeCategory === 'deposits'
                  ? memberNameMap.get(item.memberId) || item.memberId
                  : activeCategory === 'loans'
                  ? item.borrowerName
                  : activeCategory === 'bank'
                  ? item.bankName
                  : item.category;

              const subtitle =
                activeCategory === 'members'
                  ? `আইডি: ${toBanglaNumber(item.id)} · ${item.mobile}`
                  : `${toBanglaNumber(item.date)} · ${item.note || '—'}`;

              return (
                <div
                  key={item.id}
                  className={`rounded-xl border p-3.5 space-y-2.5 transition ${
                    checked ? 'border-[#C6933A] bg-[#FDF8EC]/50' : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSelectOne(item.id)}
                        className="mt-1 h-4 w-4 accent-[#0F213E] shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-[#0F213E] truncate">{title}</p>
                        <p className="text-[11px] text-slate-500 font-sans truncate">{subtitle}</p>
                      </div>
                    </div>
                    {activeCategory !== 'members' && (
                      <span className="text-xs font-black text-[#0F213E] tabular-nums shrink-0">
                        {formatBengaliCurrency(item.amount)}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold">
                      {activeCategory === 'members' ? (
                        <span className="text-slate-600 truncate max-w-[160px]">{item.address}</span>
                      ) : (
                        <>
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-[#0F213E]">
                            {item.period === 'prior' ? activePeriodLabels.priorShort : activePeriodLabels.sinceShort}
                          </span>
                          {item.type && (
                            <span className="px-2 py-0.5 rounded bg-[#FDF8EC] text-[#8C6219]">
                              {activeCategory === 'deposits'
                                ? item.type === 'deposit' ? 'জমা' : 'ফেরত'
                                : activeCategory === 'loans'
                                ? item.type === 'give' ? 'ঋণ প্রদান' : 'ঋণ ফেরত'
                                : item.type === 'deposit' ? 'জমা' : item.type === 'profit' ? 'লভ্যাংশ' : 'উত্তোলন'}
                            </span>
                          )}
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="py-1.5 px-3 rounded-lg bg-[#0F213E] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Edit className="h-3.5 w-3.5 text-[#D8A24A]" />
                        <span>এডিট</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteTarget({
                            ids: [item.id],
                            label: `${title}${item.amount ? ' (' + formatBengaliCurrency(item.amount) + ')' : ''}`,
                            category: activeCategory
                          })
                        }
                        className="py-1.5 px-2.5 rounded-lg bg-red-50 text-red-700 border border-red-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>ডিলিট</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table View (md+) */}
        <div className="hidden md:block overflow-x-auto rounded-xl border border-[#CBD5E1]">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#0F213E] text-white font-bold text-[11px]">
                <th className="py-3 px-3 w-10 text-center border-r border-white/15">
                  <input
                    type="checkbox"
                    checked={selectedIds.length === filteredRecords.length && filteredRecords.length > 0}
                    onChange={toggleSelectAll}
                    className="h-4 w-4 accent-[#C6933A] cursor-pointer"
                  />
                </th>
                <th className="py-3 px-3 border-r border-white/15">
                  {activeCategory === 'members'
                    ? 'সদস্যের নাম ও আইডি'
                    : activeCategory === 'deposits'
                    ? 'সদস্য ও বিবরণ'
                    : activeCategory === 'loans'
                    ? 'ঋণগ্রহীতা ও বিবরণ'
                    : activeCategory === 'bank'
                    ? 'ব্যাংকের নাম ও বিবরণ'
                    : 'খাত ও বিবরণ'}
                </th>
                <th className="py-3 px-3 border-r border-white/15">
                  {activeCategory === 'members' ? 'মোবাইল ও ঠিকানা' : 'তারিখ ও সময়কাল'}
                </th>
                <th className="py-3 px-3 border-r border-white/15 text-right">
                  {activeCategory === 'members' ? 'নিবন্ধন তারিখ' : 'পরিমাণ / ধরন'}
                </th>
                <th className="py-3 px-3 text-center w-36">অ্যাকশন (এডিট / ডিলিট)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400 italic">
                    খোঁজকৃত তথ্যের সাথে মিলে যাওয়ার মতো কোনো রেকর্ড পাওয়া যায়নি।
                  </td>
                </tr>
              ) : (
                filteredRecords.map((item, idx) => {
                  const checked = selectedIds.includes(item.id);
                  const displayTitle =
                    activeCategory === 'members'
                      ? item.name
                      : activeCategory === 'deposits'
                      ? memberNameMap.get(item.memberId) || `সদস্য আইডি: ${item.memberId}`
                      : activeCategory === 'loans'
                      ? item.borrowerName
                      : activeCategory === 'bank'
                      ? item.bankName
                      : item.category;

                  return (
                    <tr
                      key={item.id}
                      className={checked ? 'bg-[#FDF8EC]' : idx % 2 === 1 ? 'bg-[#F8FAFC]' : 'bg-white'}
                    >
                      <td className="py-2.5 px-3 text-center border-r border-slate-200">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelectOne(item.id)}
                          className="h-4 w-4 accent-[#0F213E] cursor-pointer"
                        />
                      </td>
                      <td className="py-2.5 px-3 border-r border-slate-200">
                        <div className="font-extrabold text-[#0F213E]">{displayTitle}</div>
                        <div className="text-[11px] text-slate-500 font-sans truncate max-w-sm">
                          {activeCategory === 'members'
                            ? `আইডি: ${toBanglaNumber(item.id)} · ডিজিটাল: ${getDigitalIdForMember(item)}`
                            : item.note || '—'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 border-r border-slate-200 font-sans">
                        {activeCategory === 'members' ? (
                          <div>
                            <div className="font-bold text-slate-800">{item.mobile}</div>
                            <div className="text-[11px] text-slate-500">{item.address}</div>
                          </div>
                        ) : (
                          <div>
                            <div className="font-bold text-slate-800">{toBanglaNumber(item.date)}</div>
                            <div className="text-[10.5px] text-slate-500">
                              {item.period === 'prior' ? activePeriodLabels.priorTitle : activePeriodLabels.sinceTitle}
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 border-r border-slate-200 text-right font-sans tabular-nums">
                        {activeCategory === 'members' ? (
                          <span className="font-bold text-slate-700">{toBanglaNumber(item.createdAt)}</span>
                        ) : (
                          <div>
                            <div className="font-black text-[#0F213E]">{formatBengaliCurrency(item.amount)}</div>
                            {item.type && (
                              <div className="text-[10.5px] font-bold text-[#8C6219]">
                                {activeCategory === 'deposits'
                                  ? item.type === 'deposit' ? 'সঞ্চয় জমা (+)' : 'সঞ্চয় ফেরত (-)'
                                  : activeCategory === 'loans'
                                  ? item.type === 'give' ? 'এককালীন ঋণ প্রদান' : 'ঋণ ফেরত পরিশোধ'
                                  : item.type === 'deposit' ? 'ব্যাংক জমা' : item.type === 'profit' ? 'ব্যাংক লভ্যাংশ' : 'ব্যাংক উত্তোলন'}
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-2 px-3 text-center">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="py-1.5 px-2.5 rounded-lg bg-[#F7F5EE] hover:bg-[#EFECE1] text-[#0F213E] border border-slate-200 font-bold text-[11px] flex items-center gap-1 cursor-pointer transition"
                          >
                            <Edit className="h-3.5 w-3.5 text-[#C6933A]" />
                            <span>এডিট</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTarget({
                                ids: [item.id],
                                label: `${displayTitle}${item.amount ? ' (' + formatBengaliCurrency(item.amount) + ')' : ''}`,
                                category: activeCategory
                              })
                            }
                            className="py-1.5 px-2.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-bold text-[11px] flex items-center gap-1 cursor-pointer transition"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>ডিলিট</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Record Modal */}
      {modalMode && (
        <div className="fixed inset-0 z-50 bg-[#091428]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="fixed inset-0" onClick={() => setModalMode(null)} />
          <div className="relative z-10 bg-white rounded-2xl border border-[#E2E7F0] shadow-2xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-extrabold text-[#0F213E] flex items-center gap-2">
                {modalMode === 'add' ? (
                  <Plus className="h-4 w-4 text-[#C6933A]" />
                ) : (
                  <Edit className="h-4 w-4 text-[#C6933A]" />
                )}
                <span>
                  {modalMode === 'add' ? 'নতুন তথ্য যোগ করুন' : 'তথ্য সংশোধন ও আপডেট'}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="space-y-3.5 text-xs font-semibold text-[#0F213E]">
              {activeCategory === 'members' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-600 font-bold mb-1">সদস্য আইডি *</label>
                      <input
                        type="text"
                        required
                        disabled={modalMode === 'edit'}
                        value={formData.id || ''}
                        onChange={(e) => setFormData({ ...formData, id: e.target.value })}
                        className="w-full p-2.5 rounded-xl border border-slate-300 font-bold disabled:bg-slate-100 disabled:text-slate-500"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 font-bold mb-1">নিবন্ধন তারিখ</label>
                      <input
                        type="date"
                        value={formData.createdAt || todayStr}
                        onChange={(e) => setFormData({ ...formData, createdAt: e.target.value })}
                        className="w-full p-2.5 rounded-xl border border-slate-300 font-bold"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-slate-600 font-bold mb-1">সদস্যের নাম *</label>
                    <input
                      type="text"
                      required
                      value={formData.name || ''}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full p-2.5 rounded-xl border border-slate-300 font-bold"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-600 font-bold mb-1">মোবাইল নম্বর *</label>
                      <input
                        type="tel"
                        required
                        value={formData.mobile || ''}
                        onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                        className="w-full p-2.5 rounded-xl border border-slate-300 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 font-bold mb-1">লগইন পাসওয়ার্ড (ঐচ্ছিক)</label>
                      <input
                        type="text"
                        placeholder="ফাঁকা রাখলে ডিফল্ট"
                        value={formData.password || ''}
                        onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                        className="w-full p-2.5 rounded-xl border border-slate-300 font-bold"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-slate-600 font-bold mb-1">ঠিকানা / গ্রাম *</label>
                    <input
                      type="text"
                      required
                      value={formData.address || ''}
                      onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                      className="w-full p-2.5 rounded-xl border border-slate-300 font-bold"
                    />
                  </div>
                </>
              )}

              {activeCategory === 'deposits' && (
                <>
                  <div>
                    <label className="block text-slate-600 font-bold mb-1">সদস্য নির্বাচন *</label>
                    <select
                      required
                      value={formData.memberId || ''}
                      onChange={(e) => setFormData({ ...formData, memberId: e.target.value })}
                      className="w-full p-2.5 rounded-xl border border-slate-300 bg-white font-bold"
                    >
                      <option value="">-- সদস্য বাছাই করুন --</option>
                      {members.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} (আইডি: {m.id})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-600 font-bold mb-1">ধরন *</label>
                      <select
                        value={formData.type || 'deposit'}
                        onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                        className="w-full p-2.5 rounded-xl border border-slate-300 bg-white font-bold"
                      >
                        <option value="deposit">সঞ্চয় জমা (+)</option>
                        <option value="return">সঞ্চয় ফেরত (-)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-600 font-bold mb-1">টাকার পরিমাণ *</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        value={formData.amount || ''}
                        onChange={(e) => setFormData({ ...formData, amount: cleanDigits(e.target.value) })}
                        className="w-full p-2.5 rounded-xl border border-slate-300 font-bold"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-600 font-bold mb-1">তারিখ *</label>
                      <input
                        type="date"
                        required
                        value={formData.date || todayStr}
                        onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                        className="w-full p-2.5 rounded-xl border border-slate-300 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 font-bold mb-1">সময়কাল *</label>
                      <select
                        value={formData.period || 'since_12_march'}
                        onChange={(e) => setFormData({ ...formData, period: e.target.value })}
                        className="w-full p-2.5 rounded-xl border border-slate-300 bg-white font-bold"
                      >
                        <option value="since_12_march">{activePeriodLabels.sinceTitle}</option>
                        <option value="prior">{activePeriodLabels.priorTitle}</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-slate-600 font-bold mb-1">মন্তব্য / বিবরণ</label>
                    <input
                      type="text"
                      value={formData.note || ''}
                      onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                      className="w-full p-2.5 rounded-xl border border-slate-300 font-bold"
                    />
                  </div>
                </>
              )}

              {activeCategory === 'loans' && (
                <>
                  <div>
                    <label className="block text-slate-600 font-bold mb-1">ঋণগ্রহীতা সদস্য (অথবা বাইরের ব্যক্তি)</label>
                    <select
                      value={formData.memberId || ''}
                      onChange={(e) => {
                        const m = members.find((x) => x.id === e.target.value);
                        setFormData({
                          ...formData,
                          memberId: e.target.value,
                          borrowerName: m ? m.name : formData.borrowerName
                        });
                      }}
                      className="w-full p-2.5 rounded-xl border border-slate-300 bg-white font-bold"
                    >
                      <option value="">-- বাইরের ঋণগ্রহীতা --</option>
                      {members.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} (আইডি: {m.id})
                        </option>
                      ))}
                    </select>
                  </div>
                  {!formData.memberId && (
                    <div>
                      <label className="block text-slate-600 font-bold mb-1">ঋণগ্রহীতার নাম *</label>
                      <input
                        type="text"
                        required
                        value={formData.borrowerName || ''}
                        onChange={(e) => setFormData({ ...formData, borrowerName: e.target.value })}
                        className="w-full p-2.5 rounded-xl border border-slate-300 font-bold"
                      />
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-600 font-bold mb-1">ধরন *</label>
                      <select
                        value={formData.type || 'give'}
                        onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                        className="w-full p-2.5 rounded-xl border border-slate-300 bg-white font-bold"
                      >
                        <option value="give">এককালীন ঋণ প্রদান (-)</option>
                        <option value="receive">এককালীন ঋণ ফেরত (+)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-600 font-bold mb-1">টাকার পরিমাণ *</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        value={formData.amount || ''}
                        onChange={(e) => setFormData({ ...formData, amount: cleanDigits(e.target.value) })}
                        className="w-full p-2.5 rounded-xl border border-slate-300 font-bold"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-600 font-bold mb-1">তারিখ *</label>
                      <input
                        type="date"
                        required
                        value={formData.date || todayStr}
                        onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                        className="w-full p-2.5 rounded-xl border border-slate-300 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 font-bold mb-1">সময়কাল *</label>
                      <select
                        value={formData.period || 'since_12_march'}
                        onChange={(e) => setFormData({ ...formData, period: e.target.value })}
                        className="w-full p-2.5 rounded-xl border border-slate-300 bg-white font-bold"
                      >
                        <option value="since_12_march">{activePeriodLabels.sinceTitle}</option>
                        <option value="prior">{activePeriodLabels.priorTitle}</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-slate-600 font-bold mb-1">মন্তব্য / বিবরণ</label>
                    <input
                      type="text"
                      value={formData.note || ''}
                      onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                      className="w-full p-2.5 rounded-xl border border-slate-300 font-bold"
                    />
                  </div>
                </>
              )}

              {(activeCategory === 'incomes' || activeCategory === 'expenses') && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-600 font-bold mb-1">খাতের নাম *</label>
                      <input
                        type="text"
                        required
                        placeholder={activeCategory === 'incomes' ? 'উদাঃ আবেদন ফরম ফি / লভ্যাংশ' : 'উদাঃ আপ্যায়ন / অফিস খরচ'}
                        value={formData.category || ''}
                        onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                        className="w-full p-2.5 rounded-xl border border-slate-300 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 font-bold mb-1">টাকার পরিমাণ *</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        value={formData.amount || ''}
                        onChange={(e) => setFormData({ ...formData, amount: cleanDigits(e.target.value) })}
                        className="w-full p-2.5 rounded-xl border border-slate-300 font-bold"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-600 font-bold mb-1">তারিখ *</label>
                      <input
                        type="date"
                        required
                        value={formData.date || todayStr}
                        onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                        className="w-full p-2.5 rounded-xl border border-slate-300 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 font-bold mb-1">সময়কাল *</label>
                      <select
                        value={formData.period || 'since_12_march'}
                        onChange={(e) => setFormData({ ...formData, period: e.target.value })}
                        className="w-full p-2.5 rounded-xl border border-slate-300 bg-white font-bold"
                      >
                        <option value="since_12_march">{activePeriodLabels.sinceTitle}</option>
                        <option value="prior">{activePeriodLabels.priorTitle}</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-slate-600 font-bold mb-1">ভাউচার নোট / বিবরণ</label>
                    <input
                      type="text"
                      value={formData.note || ''}
                      onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                      className="w-full p-2.5 rounded-xl border border-slate-300 font-bold"
                    />
                  </div>
                </>
              )}

              {activeCategory === 'bank' && (
                <>
                  <div>
                    <label className="block text-slate-600 font-bold mb-1">ব্যাংকের নাম *</label>
                    <select
                      value={formData.bankName || BANK_NAMES[0]}
                      onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
                      className="w-full p-2.5 rounded-xl border border-slate-300 bg-white font-bold"
                    >
                      {BANK_NAMES.map((bn) => (
                        <option key={bn} value={bn}>{bn}</option>
                      ))}
                      {formData.bankName && !BANK_NAMES.includes(formData.bankName) && (
                        <option value={formData.bankName}>{formData.bankName}</option>
                      )}
                    </select>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-600 font-bold mb-1">ধরন *</label>
                      <select
                        value={formData.type || 'deposit'}
                        onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                        className="w-full p-2.5 rounded-xl border border-slate-300 bg-white font-bold"
                      >
                        <option value="deposit">ব্যাংকে জমা</option>
                        <option value="profit">ব্যাংক প্রদত্ত লভ্যাংশ</option>
                        <option value="withdraw">ব্যাংক উত্তোলন</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-600 font-bold mb-1">টাকার পরিমাণ *</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        value={formData.amount || ''}
                        onChange={(e) => setFormData({ ...formData, amount: cleanDigits(e.target.value) })}
                        className="w-full p-2.5 rounded-xl border border-slate-300 font-bold"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-600 font-bold mb-1">তারিখ *</label>
                      <input
                        type="date"
                        required
                        value={formData.date || todayStr}
                        onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                        className="w-full p-2.5 rounded-xl border border-slate-300 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 font-bold mb-1">সময়কাল *</label>
                      <select
                        value={formData.period || 'since_12_march'}
                        onChange={(e) => setFormData({ ...formData, period: e.target.value })}
                        className="w-full p-2.5 rounded-xl border border-slate-300 bg-white font-bold"
                      >
                        <option value="since_12_march">{activePeriodLabels.sinceTitle}</option>
                        <option value="prior">{activePeriodLabels.priorTitle}</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-slate-600 font-bold mb-1">ব্যাংক নোট / বিবরণ</label>
                    <input
                      type="text"
                      value={formData.note || ''}
                      onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                      className="w-full p-2.5 rounded-xl border border-slate-300 font-bold"
                    />
                  </div>
                </>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={isBusy}
                  className="py-2.5 px-5 rounded-xl bg-[#0F213E] hover:bg-[#1A3561] text-white font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Save className="h-4 w-4 text-[#D8A24A]" />
                  <span>{modalMode === 'add' ? 'যোগ করুন' : 'আপডেট সংরক্ষণ'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete / Bulk Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-[#091428]/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="fixed inset-0" onClick={() => setDeleteTarget(null)} />
          <div className="relative z-10 bg-white rounded-2xl border border-red-100 shadow-2xl max-w-sm w-full max-h-[90dvh] overflow-y-auto p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="font-extrabold text-sm text-red-700 flex items-center gap-2">
                <Trash2 className="h-4.5 w-4.5" />
                <span>তথ্য মুছে ফেলার অনুমতি</span>
              </h3>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="p-1 rounded-lg bg-slate-100 text-slate-600 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <p className="font-semibold text-slate-700 leading-relaxed">
                আপনি কি নিশ্চিতভাবে <strong className="text-[#0F213E]">{deleteTarget.label}</strong> স্থায়ীভাবে ডাটাবেজ থেকে মুছে ফেলতে চান?
              </p>
              {deleteTarget.category === 'members' && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-[11px] text-red-800 font-bold">
                  সতর্কতা: সদস্য মুছে ফেললে উনার সাথে সম্পর্কিত সকল সঞ্চয় এবং এককালীন ঋণের রেকর্ডও মুছে যাবে।
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 text-xs">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="py-2 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={handleExecuteDelete}
                className="py-2 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold flex items-center gap-1 cursor-pointer disabled:opacity-60"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>হ্যাঁ, মুছে ফেলুন</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
