import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Wallet, 
  TrendingUp, 
  Users, 
  ArrowUpRight, 
  ArrowDownRight, 
  Landmark, 
  Award,
  BookOpen,
  DollarSign,
  FileSpreadsheet,
  ArrowRight,
  Zap,
  X,
  PlusCircle,
  CheckCircle2,
  AlertCircle,
  Building2,
  ArrowDownUp,
  Coins,
  Calendar,
  ChevronDown,
  Plus,
  Receipt,
  Database,
  Edit
} from 'lucide-react';
import { FinancialSummary, formatBengaliCurrency, toBanglaNumber, getDigitalIdForMember, isBankProfitIncomeCategory, getPeriodLabels } from '../utils';
import { Member, DepositTransaction, LoanTransaction, IncomeTransaction, ExpenseTransaction, BankTransaction, BANK_NAMES, PeriodType, PeriodLabelsConfig } from '../types';

interface DashboardProps {
  summary: FinancialSummary;
  members: Member[];
  deposits: DepositTransaction[];
  loans: LoanTransaction[];
  incomes: IncomeTransaction[];
  expenses: ExpenseTransaction[];
  bankTransactions?: BankTransaction[];
  selectedPeriod: 'all' | PeriodType;
  onPeriodChange?: (period: 'all' | PeriodType) => void;
  periodLabels?: PeriodLabelsConfig;
  onOpenEditPeriods?: () => void;
  onNavigateTab?: (tab: 'dashboard' | 'members' | 'loans' | 'transactions' | 'bank' | 'reports' | 'data_manager' | 'settings') => void;
  onNavigateToReports?: (subtab: 'easy_report' | 'statement' | 'comparison' | 'members_summary' | 'dual_period_savings') => void;
  onAddDeposit?: (dep: Omit<DepositTransaction, 'id'>) => Promise<void>;
  onAddLoan?: (loan: Omit<LoanTransaction, 'id'>) => Promise<void>;
  onAddIncome?: (inc: Omit<IncomeTransaction, 'id'>) => Promise<void>;
  onAddExpense?: (exp: Omit<ExpenseTransaction, 'id'>) => Promise<void>;
  onAddBankTransaction?: (tx: Omit<BankTransaction, 'id'>) => Promise<void>;
  quickPostSignal?: number;
}

const cleanAndConvertDigits = (val: string) => {
  const banglaDigits = {'০':'0','১':'1','২':'2','৩':'3','৪':'4','৫':'5','৬':'6','৭':'7','৮':'8','৯':'9'};
  let cleaned = val.replace(/[০-৯]/g, (match) => banglaDigits[match as keyof typeof banglaDigits] || match);
  cleaned = cleaned.replace(/[^0-9.]/g, '');
  return cleaned;
};

export default function Dashboard({
  summary,
  members,
  deposits,
  loans,
  incomes,
  expenses,
  bankTransactions = [],
  selectedPeriod,
  onPeriodChange,
  periodLabels,
  onOpenEditPeriods,
  onNavigateTab,
  onNavigateToReports,
  onAddDeposit,
  onAddLoan,
  onAddIncome,
  onAddExpense,
  onAddBankTransaction,
  quickPostSignal = 0
}: DashboardProps) {
  const [isPeriodDropdownOpen, setIsPeriodDropdownOpen] = useState(false);

  const logoUrl = (typeof window !== 'undefined' && localStorage.getItem('sh_custom_logo')) || '/icon.svg';
  const activePeriodLabels = periodLabels || getPeriodLabels();

  // Translate period label
  const periodLabel = selectedPeriod === 'all' 
    ? activePeriodLabels.allTitle 
    : selectedPeriod === 'prior' 
    ? `${activePeriodLabels.priorTitle}${activePeriodLabels.priorDesc ? ` (${activePeriodLabels.priorDesc})` : ''}` 
    : `${activePeriodLabels.sinceTitle}${activePeriodLabels.sinceDesc ? ` (${activePeriodLabels.sinceDesc})` : ''}`;

  const isAdmin = localStorage.getItem('sh_user_role') === 'admin';

  // Calculate stats for hero & flow panel
  const totalInflow = summary.totalDeposits + summary.totalIncomes + summary.totalLoansRecovered;
  const totalOutflow = summary.totalReturns + summary.totalExpenses + summary.totalLoansGiven;
  const totalMemberDeposits = summary.totalDeposits - summary.totalReturns;
  const totalLiquidFunds = summary.endingCash + summary.bankBalance;

  const ratio = totalInflow + totalOutflow > 0 ? (totalInflow / (totalInflow + totalOutflow)) * 100 : 50;

  // Build recent transactions list for the right ledger panel
  const matchesPeriod = (p: PeriodType) => selectedPeriod === 'all' || p === selectedPeriod;
  const memberNameMap = new Map(members.map(m => [m.id, m.name]));
  const recentLedger = [
    ...deposits.filter(d => matchesPeriod(d.period)).map(d => ({
      id: d.id,
      date: d.date,
      title: memberNameMap.get(d.memberId) || 'সদস্য সঞ্চয়',
      subtitle: d.note || (d.type === 'deposit' ? 'সঞ্চয় জমা' : 'আমানত ফেরত'),
      typeLabel: d.type === 'deposit' ? 'সঞ্চয় জমা' : 'আমানত ফেরত',
      isPositive: d.type === 'deposit',
      amount: d.amount
    })),
    ...loans.filter(l => matchesPeriod(l.period)).map(l => ({
      id: l.id,
      date: l.date,
      title: l.borrowerName || memberNameMap.get(l.memberId) || 'ঋণ লেনদেন',
      subtitle: l.note || (l.type === 'give' ? 'ঋণ প্রদান' : 'ঋণ আদায়'),
      typeLabel: l.type === 'give' ? 'ঋণ প্রদান' : 'ঋণ আদায়',
      isPositive: l.type === 'receive',
      amount: l.amount
    })),
    ...incomes.filter(i => matchesPeriod(i.period)).map(i => ({
      id: i.id,
      date: i.date,
      title: i.category || 'আয়',
      subtitle: i.note || 'আয় পোস্টিং',
      typeLabel: 'আয়',
      isPositive: true,
      amount: i.amount
    })),
    ...expenses.filter(e => matchesPeriod(e.period)).map(e => ({
      id: e.id,
      date: e.date,
      title: e.category || 'ব্যয়',
      subtitle: e.note || 'ব্যয় ভাউচার',
      typeLabel: 'ব্যয়',
      isPositive: false,
      amount: e.amount
    })),
    ...bankTransactions.filter(b => matchesPeriod(b.period) && b.type !== 'profit').map(b => ({
      id: b.id,
      date: b.date,
      title: b.bankName,
      subtitle: b.note || (b.type === 'deposit' ? 'ব্যাংকে জমা' : 'ব্যাংক উত্তোলন'),
      typeLabel: b.type === 'deposit' ? 'ব্যাংক জমা' : 'ব্যাংক উত্তোলন',
      isPositive: b.type === 'withdraw',
      amount: b.amount
    }))
  ]
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    .slice(0, 6);

  // Posting modal control & forms state
  const [isPostingModalOpen, setIsPostingModalOpen] = useState(false);
  const [quickPostType, setQuickPostType] = useState<'savings' | 'loan' | 'income_expense' | 'bank'>('savings');

  useEffect(() => {
    if (quickPostSignal > 0 && isAdmin) {
      setFeedback(null);
      setIsPostingModalOpen(true);
    }
  }, [quickPostSignal, isAdmin]);

  // Input states for savings/deposit/return
  const [savingsMemberId, setSavingsMemberId] = useState('');
  const [savingsType, setSavingsType] = useState<'deposit' | 'return'>('deposit');
  const [savingsAmount, setSavingsAmount] = useState('');
  const [savingsDate, setSavingsDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [savingsPeriod, setSavingsPeriod] = useState<'prior' | 'since_12_march'>('since_12_march');
  const [savingsNote, setSavingsNote] = useState('');

  // Input states for loan
  const [loanMemberId, setLoanMemberId] = useState('');
  const [loanType, setLoanType] = useState<'give' | 'receive'>('give');
  const [loanAmount, setLoanAmount] = useState('');
  const [loanDate, setLoanDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [loanPeriod, setLoanPeriod] = useState<'prior' | 'since_12_march'>('since_12_march');
  const [loanNote, setLoanNote] = useState('');

  // Input states for income_expense
  const [incExpCategory, setIncExpCategory] = useState<'income' | 'expense'>('income');
  const [incExpSource, setIncExpSource] = useState('');
  const [incExpBankName, setIncExpBankName] = useState(BANK_NAMES[0]);
  const [incExpAmount, setIncExpAmount] = useState('');
  const [incExpDate, setIncExpDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [incExpPeriod, setIncExpPeriod] = useState<'prior' | 'since_12_march'>('since_12_march');
  const [incExpNote, setIncExpNote] = useState('');

  // Input states for bank
  const [bankName, setBankName] = useState('সোনালী ব্যাংক পিএলসি (Sonali Bank)');
  const [bankType, setBankType] = useState<'deposit' | 'withdraw' | 'profit'>('deposit');
  const [bankAmount, setBankAmount] = useState('');
  const [bankDate, setBankDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [bankPeriod, setBankPeriod] = useState<'prior' | 'since_12_march'>('since_12_march');
  const [bankNote, setBankNote] = useState('');

  // Status flags
  const [feedback, setFeedback] = useState<{type: 'success' | 'error', text: string} | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const triggerFeedback = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => {
      setFeedback(null);
    }, 4500);
  };

  const handleSavingsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddDeposit) return;
    const amt = parseFloat(cleanAndConvertDigits(savingsAmount));
    if (!savingsMemberId) {
      triggerFeedback('error', 'দয়া করে সদস্য নির্বাচন করুন।');
      return;
    }
    if (isNaN(amt) || amt <= 0) {
      triggerFeedback('error', 'দয়া করে সঠিক টাকার পরিমাণ লিখুন।');
      return;
    }
    setIsSubmitting(true);
    try {
      await onAddDeposit({
        memberId: savingsMemberId,
        type: savingsType,
        amount: amt,
        date: savingsDate,
        period: savingsPeriod,
        note: savingsNote.trim() || (savingsType === 'deposit' ? 'আমানত সংগ্রহ' : 'আমানত ফেরত')
      });
      triggerFeedback('success', `সাফল্যের সাথে সঞ্চয় ${savingsType === 'deposit' ? 'জমা' : 'ফেরত'} সম্পন্ন হয়েছে!`);
      setSavingsAmount('');
      setSavingsNote('');
    } catch (err) {
      triggerFeedback('error', 'কোনো সমস্যা হয়েছে, আবার চেষ্টা করুন।');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLoanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddLoan) return;
    const amt = parseFloat(cleanAndConvertDigits(loanAmount));
    if (!loanMemberId) {
      triggerFeedback('error', 'দয়া করে সদস্য নির্বাচন করুন।');
      return;
    }
    if (isNaN(amt) || amt <= 0) {
      triggerFeedback('error', 'দয়া করে সঠিক টাকার পরিমাণ লিখুন।');
      return;
    }
    setIsSubmitting(true);
    try {
      const selectedMem = members.find(m => m.id === loanMemberId);
      await onAddLoan({
        memberId: loanMemberId,
        borrowerName: selectedMem?.name || 'অজানা সদস্য',
        type: loanType,
        amount: amt,
        date: loanDate,
        period: loanPeriod,
        note: loanNote.trim() || (loanType === 'give' ? 'ঋণ প্রদান' : 'ঋণ ফেরত আদায়')
      });
      triggerFeedback('success', `সাফল্যের সাথে ঋণ ${loanType === 'give' ? 'প্রদান করা' : 'আদায়'} হয়েছে!`);
      setLoanAmount('');
      setLoanNote('');
    } catch (err) {
      triggerFeedback('error', 'কোনো সমস্যা হয়েছে, আবার চেষ্টা করুন।');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleIncExpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(cleanAndConvertDigits(incExpAmount));
    if (!incExpSource.trim()) {
      triggerFeedback('error', 'খাতের নাম বা বিবরণ দিন।');
      return;
    }
    if (isNaN(amt) || amt <= 0) {
      triggerFeedback('error', 'দয়া করে সঠিক টাকার পরিমাণ লিখুন।');
      return;
    }
    setIsSubmitting(true);
    try {
      const isQuickBankProfit = incExpCategory === 'income' && isBankProfitIncomeCategory(incExpSource);
      if (incExpCategory === 'income') {
        if (isQuickBankProfit && onAddBankTransaction) {
          await onAddBankTransaction({
            bankName: incExpBankName,
            type: 'profit',
            amount: amt,
            date: incExpDate,
            period: incExpPeriod,
            note: incExpNote.trim() || incExpSource.trim() || 'ব্যাংক প্রদত্ত লভ্যাংশ'
          });
        } else if (onAddIncome) {
          await onAddIncome({
            category: incExpSource.trim(),
            amount: amt,
            date: incExpDate,
            period: incExpPeriod,
            note: incExpNote.trim() || 'সাধারণ আয় পোস্টিং'
          });
        }
      } else {
        if (onAddExpense) {
          await onAddExpense({
            category: incExpSource.trim(),
            amount: amt,
            date: incExpDate,
            period: incExpPeriod,
            note: incExpNote.trim() || 'সাধারণ ব্যয় পোস্টিং'
          });
        }
      }
      triggerFeedback(
        'success',
        isQuickBankProfit
          ? 'ব্যাংক লভ্যাংশ সরাসরি ব্যাংক জমায় ও আয় খতিয়ানে যুক্ত হয়েছে (হাতে নগদে নয়)!'
          : `সাফল্যের সাথে ${incExpCategory === 'income' ? 'আয়' : 'ব্যয়'} পোস্টিং সফল হয়েছে!`
      );
      setIncExpAmount('');
      setIncExpSource('');
      setIncExpNote('');
    } catch (err) {
      triggerFeedback('error', 'কোনো সমস্যা হয়েছে, আবার চেষ্টা করুন।');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBankSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddBankTransaction) return;
    const amt = parseFloat(cleanAndConvertDigits(bankAmount));
    if (isNaN(amt) || amt <= 0) {
      triggerFeedback('error', 'দয়া করে সঠিক টাকার পরিমাণ লিখুন।');
      return;
    }
    setIsSubmitting(true);
    try {
      await onAddBankTransaction({
        bankName: bankName,
        type: bankType,
        amount: amt,
        date: bankDate,
        period: bankPeriod,
        note: bankNote.trim() || (
          bankType === 'deposit'
            ? 'ব্যাংকে আমানত জমা'
            : bankType === 'profit'
            ? 'ব্যাংক প্রদত্ত লভ্যাংশ'
            : 'ব্যাংক হিসাব থেকে উত্তোলন'
        )
      });
      triggerFeedback(
        'success',
        bankType === 'deposit'
          ? 'সাফল্যের সাথে ব্যাংকে জমা পোস্টিং সফল হয়েছে!'
          : bankType === 'profit'
          ? 'ব্যাংক প্রদত্ত লভ্যাংশ সফলভাবে ব্যাংক ও আয়-ব্যয় খতিয়ানে পোস্টিং হয়েছে!'
          : 'সাফল্যের সাথে ব্যাংক হতে উত্তোলন পোস্টিং সফল হয়েছে!'
      );
      setBankAmount('');
      setBankNote('');
    } catch (err) {
      triggerFeedback('error', 'কোনো সমস্যা হয়েছে, আবার চেষ্টা করুন।');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.25 }}
      className="space-y-5"
    >
      {/* Hero Dark Navy Summary Banner (matching Reference Screenshot 1) */}
      <div className="bg-[#0F213E] text-white rounded-2xl shadow-lg border border-[#1E355A] overflow-hidden">
        {/* Upper Banner Header */}
        <div className="p-5 md:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <img
              src={logoUrl}
              alt="Association Logo"
              className="w-12 h-12 rounded-xl object-cover shrink-0 bg-white p-1 border border-[#C6933A]/50 shadow-sm"
              referrerPolicy="no-referrer"
            />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[#D8A24A] truncate">
                {periodLabel} · নিবন্ধিত সদস্য {toBanglaNumber(members.length)} জন
              </p>
              <h2 className="text-lg sm:text-xl md:text-2xl font-black text-white tracking-tight leading-snug mt-0.5 truncate">
                অধ্যক্ষ ছৈয়দ শামশুল হুদা(রা:) স্মৃতি সংসদ
              </h2>
            </div>
          </div>

          {/* Right Action Controls inside Hero */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Time Period Selector Dropdown */}
            <div className="relative">
              <button
                onClick={() => setIsPeriodDropdownOpen(!isPeriodDropdownOpen)}
                type="button"
                className="flex items-center gap-1.5 px-3 py-2 bg-[#162C4E] hover:bg-[#1E3963] text-slate-100 rounded-lg border border-[#2B4670] text-xs font-bold transition cursor-pointer whitespace-nowrap"
                title="হিসাবের সময়কাল নির্বাচন"
              >
                <Calendar className="h-3.5 w-3.5 text-[#D8A24A]" />
                <span>
                  {selectedPeriod === 'all' ? activePeriodLabels.allShort : selectedPeriod === 'prior' ? activePeriodLabels.priorShort : activePeriodLabels.sinceShort}
                </span>
                <ChevronDown className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-200 ${isPeriodDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {isPeriodDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setIsPeriodDropdownOpen(false)} />
                  <div className="absolute left-0 sm:left-auto sm:right-0 mt-1.5 w-64 bg-white border border-[#E5E0D3] shadow-xl rounded-xl p-1.5 z-50 text-xs font-semibold text-[#0F213E]">
                    {[
                      { id: 'all', label: activePeriodLabels.allTitle, desc: 'পুরাতন ও নতুন সব একত্রে' },
                      { id: 'prior', label: activePeriodLabels.priorTitle, desc: activePeriodLabels.priorDesc },
                      { id: 'since_12_march', label: activePeriodLabels.sinceTitle, desc: activePeriodLabels.sinceDesc }
                    ].map((p) => {
                      const isSelected = selectedPeriod === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            if (onPeriodChange) onPeriodChange(p.id as any);
                            setIsPeriodDropdownOpen(false);
                          }}
                          className={`w-full text-left p-2 rounded-lg transition-all flex flex-col gap-0.5 cursor-pointer ${
                            isSelected 
                              ? 'bg-[#FDF8EC] text-[#0F213E] font-bold border border-[#C6933A]/40' 
                              : 'hover:bg-[#F7F5EE] text-slate-600 hover:text-[#0F213E] border border-transparent'
                          }`}
                        >
                          <span className="text-[11px] font-bold">{p.label}</span>
                          <span className="text-[9px] text-slate-400 font-normal">{p.desc}</span>
                        </button>
                      );
                    })}
                    {isAdmin && onOpenEditPeriods && (
                      <div className="mt-1 pt-1 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => {
                            setIsPeriodDropdownOpen(false);
                            onOpenEditPeriods();
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-lg bg-[#F7F5EE] hover:bg-[#FDF8EC] text-[#0F213E] text-[11px] font-bold flex items-center gap-1.5 cursor-pointer border border-[#E5E0D3]"
                        >
                          <Edit className="h-3.5 w-3.5 text-[#C6933A]" />
                          <span>নাম ও বিবরণ এডিট করুন</span>
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setFeedback(null);
                  setIsPostingModalOpen(true);
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-[#C6933A] hover:bg-[#B3812D] text-[#0F213E] rounded-lg text-xs font-extrabold shadow-sm transition cursor-pointer whitespace-nowrap"
              >
                <Zap className="h-3.5 w-3.5" />
                <span>কুইক পোস্টিং</span>
              </button>
            )}

            {isAdmin && (
              <button
                type="button"
                onClick={() => onNavigateTab?.('data_manager')}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-[#162C4E] hover:bg-[#1E3963] text-[#F2C97D] rounded-lg border border-[#C6933A]/50 text-xs font-extrabold transition cursor-pointer whitespace-nowrap"
              >
                <Database className="h-3.5 w-3.5 text-[#D8A24A]" />
                <span>সকল তথ্য এডিট ও ডিলিট</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigateToReports?.('easy_report')}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-[#162C4E] hover:bg-[#1E3963] text-slate-100 rounded-lg border border-[#2B4670] text-xs font-bold transition cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-[#D8A24A]" />
              <span>সহজ আয়-ব্যয় রিপোর্ট</span>
            </button>
          </div>
        </div>

        {/* Lower 4-Column Metric Strip with subtle vertical dividers */}
        <div className="border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-white/10">
          {/* Metric 1: Total Liquid Funds */}
          <div className="p-5 flex flex-col justify-between gap-2">
            <span className="text-xs font-medium text-slate-300">মোট তরল তহবিল (নগদ + ব্যাংক)</span>
            <h3 className="text-2xl font-black text-white font-mono tabular-nums tracking-tight">
              {formatBengaliCurrency(totalLiquidFunds)}
            </h3>
            <span className="text-[11px] font-semibold text-[#D8A24A] tabular-nums">
              সমিতির নীট মূলধন: {formatBengaliCurrency(summary.netCapital)}
            </span>
          </div>

          {/* Metric 2: Cash in Hand */}
          <div className="p-5 flex flex-col justify-between gap-2">
            <span className="text-xs font-medium text-slate-300">হাতে নগদ (ক্যাশ ইন হ্যান্ড)</span>
            <h3 className="text-2xl font-black text-[#E0A646] font-mono tabular-nums tracking-tight">
              {formatBengaliCurrency(summary.endingCash)}
            </h3>
            <span className="text-[11px] font-medium text-[#8AA0C2] tabular-nums">
              {selectedPeriod === 'since_12_march'
                ? `পূর্ব জের: ${formatBengaliCurrency(summary.openingCash)} · চলতি নিট: ${formatBengaliCurrency(summary.endingCash - summary.openingCash)}`
                : `সদস্য সঞ্চয় স্থিতি: ${formatBengaliCurrency(totalMemberDeposits)}`}
            </span>
          </div>

          {/* Metric 3: Bank Balance */}
          <div className="p-5 flex flex-col justify-between gap-2">
            <span className="text-xs font-medium text-slate-300">ব্যাংক একাউন্ট স্থিতি</span>
            <h3 className="text-2xl font-black text-white font-mono tabular-nums tracking-tight">
              {formatBengaliCurrency(summary.bankBalance)}
            </h3>
            <span className="text-[11px] font-semibold text-[#4ADE80] tabular-nums">
              ব্যাংক প্রদত্ত লাভ: {formatBengaliCurrency(summary.bankProfits)}
            </span>
          </div>

          {/* Metric 4: Outstanding Loans */}
          <div className="p-5 flex flex-col justify-between gap-2">
            <span className="text-xs font-medium text-slate-300">মাঠে চলমান ঋণ বকেয়া</span>
            <h3 className="text-2xl font-black text-white font-mono tabular-nums tracking-tight">
              {formatBengaliCurrency(summary.outstandingLoans)}
            </h3>
            <span className="text-[11px] font-medium text-[#8AA0C2] tabular-nums">
              সাধারণ আয়: {formatBengaliCurrency(summary.totalIncomes)} · ব্যয়: {formatBengaliCurrency(summary.totalExpenses)}
            </span>
          </div>
        </div>
      </div>

      {/* Horizontal Quick Shortcut Menu Strip (6 crisp white cards matching Screenshot 1) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          {
            label: 'সদস্য ও পাশ বই',
            icon: BookOpen,
            onClick: () => onNavigateTab?.('members')
          },
          {
            label: 'সঞ্চয় আদায়',
            icon: Receipt,
            onClick: () => {
              if (isAdmin) {
                setFeedback(null);
                setQuickPostType('savings');
                setIsPostingModalOpen(true);
              } else {
                onNavigateTab?.('members');
              }
            }
          },
          {
            label: 'আয় / ব্যয় ভাউচার',
            icon: ArrowDownUp,
            onClick: () => onNavigateTab?.('transactions')
          },
          {
            label: 'ব্যাংক ও লাভ',
            icon: Building2,
            onClick: () => onNavigateTab?.('bank')
          },
          {
            label: 'এককালীন ঋণ',
            icon: Coins,
            onClick: () => onNavigateTab?.('loans')
          },
          {
            label: 'আর্থিক প্রতিবেদন',
            icon: FileSpreadsheet,
            onClick: () => onNavigateToReports?.('easy_report')
          }
        ].map((btn) => {
          const IconComp = btn.icon;
          return (
            <button
              key={btn.label}
              type="button"
              onClick={btn.onClick}
              className="bg-white hover:bg-[#FDFBF5] border border-[#E5E0D3] hover:border-[#C6933A] rounded-xl px-3.5 py-3 flex items-center gap-2.5 text-xs font-bold text-[#0F213E] shadow-2xs transition cursor-pointer whitespace-nowrap min-h-[44px]"
            >
              <IconComp className="h-4 w-4 text-[#C6933A] shrink-0" />
              <span className="truncate">{btn.label}</span>
            </button>
          );
        })}
      </div>

      {/* Bottom 2-Column Content Grid matching Reference Screenshot 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: Cash Flow Summary & Breakdown */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E5E0D3] p-5 flex flex-col justify-between space-y-5 shadow-2xs">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-[#0F213E]">তহবিল সারসংক্ষেপ ও প্রবাহ</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">আগমন ও বহিগর্মন অনুপাত ({periodLabel})</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateToReports?.('easy_report')}
              className="text-xs font-bold text-[#B3812D] hover:text-[#0F213E] flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition"
            >
              <span>বিস্তারিত দেখুন</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600 font-medium">মোট আগমন (আমানত + আয় + ঋণ আদায়)</span>
              <span className="font-bold text-[#0F213E] font-mono tabular-nums">{formatBengaliCurrency(totalInflow)}</span>
            </div>

            <div className="w-full bg-[#EFECE1] h-5 rounded-full overflow-hidden flex">
              <div 
                className="bg-[#0F213E] h-full flex items-center justify-center text-[10px] text-white font-bold transition-all duration-500" 
                style={{ width: `${ratio}%` }}
              >
                {ratio > 14 ? `${toBanglaNumber(Math.round(ratio))}% আগমন` : ''}
              </div>
              <div 
                className="bg-[#C6933A] h-full flex items-center justify-center text-[10px] text-white font-bold transition-all duration-500" 
                style={{ width: `${100 - ratio}%` }}
              >
                {100 - ratio > 14 ? `${toBanglaNumber(Math.round(100 - ratio))}% বহির্গমন` : ''}
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600 font-medium">মোট বহিগর্মন (ফেরত + ব্যয় + ঋণ প্রদান)</span>
              <span className="font-bold text-[#B3812D] font-mono tabular-nums">{formatBengaliCurrency(totalOutflow)}</span>
            </div>
          </div>

          <div className="divide-y divide-[#EFECE1] border-t border-[#EFECE1] pt-1 text-xs">
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600 font-medium">মোট সংগৃহীত আমানত</span>
              <span className="font-bold text-[#0F213E] font-mono tabular-nums">{formatBengaliCurrency(summary.totalDeposits)}</span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600 font-medium">মোট আমানত ফেরত</span>
              <span className="font-bold text-red-700 font-mono tabular-nums">{formatBengaliCurrency(summary.totalReturns)}</span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600 font-medium">নিট সদস্য সঞ্চয় স্থিতি</span>
              <span className="font-bold text-[#0F213E] font-mono tabular-nums">{formatBengaliCurrency(totalMemberDeposits)}</span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600 font-medium">নিট মুনাফা (আয় - ব্যয়)</span>
              <span className={`font-bold font-mono tabular-nums ${summary.netProfit >= 0 ? 'text-green-700' : 'text-red-700'}`}>
                {formatBengaliCurrency(summary.netProfit)}
              </span>
            </div>
          </div>
        </div>

        {/* Right Column: Recent Ledger Table (matching Screenshot 1) */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E5E0D3] p-5 shadow-2xs flex flex-col">
          <div className="flex items-start justify-between gap-2 pb-4 border-b border-[#EFECE1]">
            <div>
              <h3 className="text-sm font-extrabold text-[#0F213E]">সর্বশেষ হিসাব খতিয়ান</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">প্রতিটি লেনদেনের তারিখ, খাত ও পরিমাণ</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab?.('transactions')}
              className="text-xs font-bold text-[#B3812D] hover:text-[#0F213E] flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition"
            >
              <span>সব ভাউচার</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EFECE1] text-[11px] font-bold text-slate-500">
                  <th className="py-2.5 px-2">তারিখ</th>
                  <th className="py-2.5 px-2">বিবরণ / খাত</th>
                  <th className="py-2.5 px-2">ধরণ</th>
                  <th className="py-2.5 px-2 text-right">পরিমাণ (৳)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3EFE4] text-xs">
                {recentLedger.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-12 text-center text-slate-400 font-medium">
                      এখনো কোনো লেনদেন যুক্ত হয়নি।
                    </td>
                  </tr>
                ) : (
                  recentLedger.map((item) => (
                    <tr key={item.id} className="hover:bg-[#FDFBF5] transition-colors">
                      <td className="py-2.5 px-2 text-[11px] text-slate-500 font-mono whitespace-nowrap tabular-nums">
                        {toBanglaNumber(item.date)}
                      </td>
                      <td className="py-2.5 px-2 min-w-[140px]">
                        <p className="font-bold text-[#0F213E] truncate max-w-[200px]">{item.title}</p>
                        <p className="text-[10px] text-slate-400 truncate max-w-[200px]">{item.subtitle}</p>
                      </td>
                      <td className="py-2.5 px-2 text-[11px] font-semibold text-slate-600 whitespace-nowrap">
                        {item.typeLabel}
                      </td>
                      <td className={`py-2.5 px-2 text-right font-bold font-mono tabular-nums whitespace-nowrap ${item.isPositive ? 'text-[#0F213E]' : 'text-[#B3812D]'}`}>
                        {item.isPositive ? '+' : '-'}{formatBengaliCurrency(item.amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* QUICK POSTING OVERLAY / MODAL DIALOG */}
      <AnimatePresence>
        {isPostingModalOpen && (
          <div className="fixed inset-0 bg-[#091428]/65 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0, y: 15 }}
              className="bg-white rounded-2xl shadow-2xl border border-[#E5E0D3] w-full max-w-lg max-h-[90dvh] overflow-hidden flex flex-col"
            >
              {/* Header */}
              <div className="bg-[#0F213E] text-white px-5 py-4 flex items-center justify-between border-b border-[#1E355A] shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="p-1.5 bg-[#C6933A] rounded-lg text-[#0F213E]">
                    <Zap className="h-4 w-4 fill-current" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-[15px] font-sans">কুইক ট্রানজেকশন পোস্টিং</h3>
                    <p className="text-[10px] text-[#D8A24A] font-sans">১-ক্লিক পোস্টিং প্যানেল</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsPostingModalOpen(false)}
                  className="p-1.5 bg-white/10 hover:bg-white/20 text-white rounded-lg transition-colors cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Segmented Category Buttons - Scrollable on small phones */}
              <div className="p-3 sm:p-4 border-b border-stone-200 bg-slate-50 flex overflow-x-auto flex-nowrap no-scrollbar gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => { setFeedback(null); setQuickPostType('savings'); }}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    quickPostType === 'savings'
                      ? 'bg-[#0F213E] text-white shadow-sm'
                      : 'bg-white text-stone-600 hover:bg-stone-100 border border-stone-200'
                  }`}
                >
                  <Wallet className="h-3.5 w-3.5" />
                  <span>সঞ্চয়</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setFeedback(null); setQuickPostType('loan'); }}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    quickPostType === 'loan'
                      ? 'bg-[#0F213E] text-white shadow-sm'
                      : 'bg-white text-stone-600 hover:bg-stone-100 border border-stone-200'
                  }`}
                >
                  <Coins className="h-3.5 w-3.5" />
                  <span>এককালীন ঋণ</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setFeedback(null); setQuickPostType('income_expense'); setIncExpCategory('income'); }}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    quickPostType === 'income_expense' && incExpCategory === 'income'
                      ? 'bg-[#0F213E] text-white shadow-sm'
                      : 'bg-white text-stone-600 hover:bg-stone-100 border border-stone-200'
                  }`}
                >
                  <ArrowUpRight className="h-3.5 w-3.5 text-emerald-600" />
                  <span>আয়</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setFeedback(null); setQuickPostType('income_expense'); setIncExpCategory('expense'); }}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    quickPostType === 'income_expense' && incExpCategory === 'expense'
                      ? 'bg-[#0F213E] text-white shadow-sm'
                      : 'bg-white text-stone-600 hover:bg-stone-100 border border-stone-200'
                  }`}
                >
                  <ArrowDownRight className="h-3.5 w-3.5 text-red-600" />
                  <span>ব্যয়</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setFeedback(null); setQuickPostType('bank'); }}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    quickPostType === 'bank'
                      ? 'bg-[#0F213E] text-white shadow-sm'
                      : 'bg-white text-stone-600 hover:bg-stone-100 border border-stone-200'
                  }`}
                >
                  <Building2 className="h-3.5 w-3.5" />
                  <span>ব্যাংক হিসাব</span>
                </button>
              </div>

              {/* Feedbacks Panel */}
              {feedback && (
                <div className={`p-3 px-5 text-stone-900 border-b flex items-center gap-2.5 text-xs font-semibold shrink-0 ${
                  feedback.type === 'success' 
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950' 
                    : 'bg-rose-50 border-rose-200 text-rose-950'
                }`}>
                  {feedback.type === 'success' ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertCircle className="h-4 w-4 text-red-600 shrink-0" />
                  )}
                  <span>{feedback.text}</span>
                </div>
              )}

              {/* Form Body Scroll area */}
              <div className="p-4 sm:p-5 flex-1 overflow-y-auto">
                {quickPostType === 'savings' && (
                  <form onSubmit={handleSavingsSubmit} className="space-y-4">
                    <div>
                      <label className="block text-[11px] font-bold text-gray-750 mb-1 font-sans">সদস্য নির্বাচন করুন *</label>
                      <select
                        value={savingsMemberId}
                        onChange={(e) => setSavingsMemberId(e.target.value)}
                        className="w-full text-xs p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-555 bg-white text-emerald-950 font-sans font-bold"
                        required
                      >
                        <option value="">-- সদস্য বেছে নিন --</option>
                        {members.map(m => (
                          <option key={m.id} value={m.id}>
                            [{getDigitalIdForMember(m)}] {m.name} {m.mobile ? `(${m.mobile})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-gray-750 mb-1 font-sans">লেনদেনের ধরন *</label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setSavingsType('deposit')}
                          className={`py-2 px-3 text-xs font-bold rounded-lg border text-center cursor-pointer transition ${
                            savingsType === 'deposit'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-500 font-extrabold ring-2 ring-emerald-300/30'
                              : 'bg-white text-gray-600 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          আমানত / সঞ্চয় জমা (+)
                        </button>
                        <button
                          type="button"
                          onClick={() => setSavingsType('return')}
                          className={`py-2 px-3 text-xs font-bold rounded-lg border text-center cursor-pointer transition ${
                            savingsType === 'return'
                              ? 'bg-red-50 text-red-800 border-red-500 font-extrabold ring-2 ring-red-300/30'
                              : 'bg-white text-gray-600 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          আমানত ফেরত (-)
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[11px] font-bold text-gray-750 mb-1 font-sans">টাকার পরিমাণ (টাকা) *</label>
                        <input
                          type="text"
                          placeholder="উদাঃ ৫০০"
                          value={savingsAmount}
                          onChange={(e) => setSavingsAmount(cleanAndConvertDigits(e.target.value))}
                          className="w-full text-xs p-2.5 border border-slate-350 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-555 font-bold font-sans"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-gray-750 mb-1 font-sans">তারিখ *</label>
                        <input
                          type="date"
                          value={savingsDate}
                          onChange={(e) => setSavingsDate(e.target.value)}
                          className="w-full text-xs p-2 border border-slate-350 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-555 font-bold font-sans"
                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[11px] font-bold text-gray-750 mb-1 font-sans">সময়কাল বিভাগ *</label>
                        <select
                          value={savingsPeriod}
                          onChange={(e) => setSavingsPeriod(e.target.value as any)}
                          className="w-full text-xs p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-555 bg-white font-sans font-bold"
                          required
                        >
                          <option value="since_12_march">{activePeriodLabels.sinceTitle}</option>
                          <option value="prior">{activePeriodLabels.priorTitle}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-gray-750 mb-1 font-sans">মন্তব্য/নোট (ঐচ্ছিক)</label>
                        <input
                          type="text"
                          placeholder="উদাঃ সাপ্তাহিক সঞ্চয়"
                          value={savingsNote}
                          onChange={(e) => setSavingsNote(e.target.value)}
                          className="w-full text-xs p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-555 font-sans"
                        />
                      </div>
                    </div>

                    <div className="pt-2 flex justify-end gap-2.5">
                      <button
                        type="button"
                        onClick={() => setIsPostingModalOpen(false)}
                        className="py-2 px-4 border border-stone-300 bg-white text-stone-600 rounded-lg text-xs font-bold cursor-pointer hover:bg-stone-50"
                      >
                        বন্ধ করুন
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="py-2 px-5 bg-[#0F213E] hover:bg-[#183259] text-white rounded-lg text-xs font-bold cursor-pointer flex items-center gap-1.5"
                      >
                        {isSubmitting ? 'পোস্ট হচ্ছে...' : 'জমা পোস্টিং করুন'}
                      </button>
                    </div>
                  </form>
                )}

                {quickPostType === 'loan' && (
                  <form onSubmit={handleLoanSubmit} className="space-y-4">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1 font-sans">সদস্য নির্বাচন করুন *</label>
                      <select
                        value={loanMemberId}
                        onChange={(e) => setLoanMemberId(e.target.value)}
                        className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C6933A] bg-white text-[#0F213E] font-sans font-bold"
                        required
                      >
                        <option value="">-- সদস্য বেছে নিন --</option>
                        {members.map(m => (
                          <option key={m.id} value={m.id}>
                            [{getDigitalIdForMember(m)}] {m.name} {m.mobile ? `(${m.mobile})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1 font-sans">ধার লেনদেনের ধরণ *</label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setLoanType('give')}
                          className={`py-2 px-3 text-xs font-bold rounded-lg border text-center cursor-pointer transition ${
                            loanType === 'give'
                              ? 'bg-amber-50 text-amber-900 border-amber-500 font-extrabold ring-2 ring-amber-300/30'
                              : 'bg-white text-gray-600 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          এককালীন ঋণ প্রদান (-)
                        </button>
                        <button
                          type="button"
                          onClick={() => setLoanType('receive')}
                          className={`py-2 px-3 text-xs font-bold rounded-lg border text-center cursor-pointer transition ${
                            loanType === 'receive'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-500 font-extrabold ring-2 ring-emerald-300/30'
                              : 'bg-white text-gray-600 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          ঋণ ফেরত পরিশোধ (+)
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1 font-sans">টাকার পরিমাণ (টাকা) *</label>
                        <input
                          type="text"
                          placeholder="উদাঃ ৫০০০"
                          value={loanAmount}
                          onChange={(e) => setLoanAmount(cleanAndConvertDigits(e.target.value))}
                          className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C6933A] font-bold font-sans"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1 font-sans">তারিখ *</label>
                        <input
                          type="date"
                          value={loanDate}
                          onChange={(e) => setLoanDate(e.target.value)}
                          className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C6933A] font-bold font-sans"
                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1 font-sans">সময়কাল বিভাগ *</label>
                        <select
                          value={loanPeriod}
                          onChange={(e) => setLoanPeriod(e.target.value as any)}
                          className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C6933A] bg-white font-sans font-bold"
                          required
                        >
                          <option value="since_12_march">{activePeriodLabels.sinceTitle}</option>
                          <option value="prior">{activePeriodLabels.priorTitle}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1 font-sans">মন্তব্য/নোট (ঐচ্ছিক)</label>
                        <input
                          type="text"
                          placeholder="উদাঃ এককালীন ঋণ"
                          value={loanNote}
                          onChange={(e) => setLoanNote(e.target.value)}
                          className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C6933A] font-sans"
                        />
                      </div>
                    </div>

                    <div className="pt-2 flex justify-end gap-2.5">
                      <button
                        type="button"
                        onClick={() => setIsPostingModalOpen(false)}
                        className="py-2 px-4 border border-stone-300 bg-white text-stone-600 rounded-lg text-xs font-bold cursor-pointer hover:bg-stone-50"
                      >
                        বন্ধ করুন
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="py-2 px-5 bg-[#0F213E] hover:bg-[#183259] text-white rounded-lg text-xs font-bold cursor-pointer flex items-center gap-1.5"
                      >
                        {isSubmitting ? 'পোস্ট হচ্ছে...' : 'ঋণ সংযোজন পোস্টিং'}
                      </button>
                    </div>
                  </form>
                )}

                {quickPostType === 'income_expense' && (
                  <form onSubmit={handleIncExpSubmit} className="space-y-4">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1 font-sans">পরিচালন খাত বা বিবরণ *</label>
                      <input
                        type="text"
                        placeholder={incExpCategory === 'income' ? 'উদাঃ নতুন ফরম বিক্রয় ফি' : 'উদাঃ চা-নাস্তা খরচ'}
                        value={incExpSource}
                        onChange={(e) => setIncExpSource(e.target.value)}
                        className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C6933A] font-semibold text-[#0F213E] font-sans"
                        required
                      />
                    </div>

                    {incExpCategory === 'income' && isBankProfitIncomeCategory(incExpSource) && (
                      <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
                        {onAddBankTransaction && (
                          <div>
                            <label className="block text-[11px] font-bold text-amber-950 mb-1 font-sans">ব্যাংক নির্বাচন করুন *</label>
                            <select
                              value={incExpBankName}
                              onChange={(e) => setIncExpBankName(e.target.value)}
                              className="w-full text-xs p-2 border border-amber-300 rounded-lg bg-white text-[#0F213E] font-sans font-bold"
                            >
                              {BANK_NAMES.map(name => (
                                <option key={name} value={name}>{name}</option>
                              ))}
                            </select>
                          </div>
                        )}
                        <p className="text-[11px] text-amber-900 font-medium leading-relaxed">
                          💡 ব্যাংক লভ্যাংশ সরাসরি ব্যাংকের ব্যালেন্স ও আয় খতিয়ানে যুক্ত হবে; উত্তোলন না করা পর্যন্ত হাতে নগদে যোগ হবে না।
                        </p>
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1 font-sans">টাকার পরিমাণ (টাকা) *</label>
                        <input
                          type="text"
                          placeholder="উদাঃ ২৫০"
                          value={incExpAmount}
                          onChange={(e) => setIncExpAmount(cleanAndConvertDigits(e.target.value))}
                          className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C6933A] font-bold font-sans"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1 font-sans">তারিখ *</label>
                        <input
                          type="date"
                          value={incExpDate}
                          onChange={(e) => setIncExpDate(e.target.value)}
                          className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C6933A] font-bold font-sans"
                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1 font-sans">সময়কাল বিভাগ *</label>
                        <select
                          value={incExpPeriod}
                          onChange={(e) => setIncExpPeriod(e.target.value as any)}
                          className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C6933A] bg-white font-sans font-bold"
                          required
                        >
                          <option value="since_12_march">{activePeriodLabels.sinceTitle}</option>
                          <option value="prior">{activePeriodLabels.priorTitle}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1 font-sans">অতিরিক্ত তথ্য (ঐচ্ছিক)</label>
                        <input
                          type="text"
                          placeholder="উদাঃ চালান নং ১২০"
                          value={incExpNote}
                          onChange={(e) => setIncExpNote(e.target.value)}
                          className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C6933A] font-sans"
                        />
                      </div>
                    </div>

                    <div className="pt-2 flex justify-end gap-2.5">
                      <button
                        type="button"
                        onClick={() => setIsPostingModalOpen(false)}
                        className="py-2 px-4 border border-stone-300 bg-white text-stone-600 rounded-lg text-xs font-bold cursor-pointer hover:bg-stone-50"
                      >
                        বন্ধ করুন
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className={`py-2 px-5 text-white rounded-lg text-xs font-bold cursor-pointer flex items-center gap-1.5 ${
                          incExpCategory === 'income' ? 'bg-[#0F213E] hover:bg-[#183259]' : 'bg-red-700 hover:bg-red-800'
                        }`}
                      >
                        {isSubmitting ? 'পোস্ট হচ্ছে...' : `${incExpCategory === 'income' ? 'আয়' : 'ব্যয়'} পোস্টিং করুন`}
                      </button>
                    </div>
                  </form>
                )}

                {quickPostType === 'bank' && (
                  <form onSubmit={handleBankSubmit} className="space-y-4">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1 font-sans">ব্যাংক নির্বাচন করুন *</label>
                      <select
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C6933A] bg-white text-[#0F213E] font-sans font-bold"
                        required
                      >
                        {BANK_NAMES.map(name => (
                          <option key={name} value={name}>{name}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1 font-sans">ব্যাংক লেনদেনের ধরণ *</label>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => setBankType('deposit')}
                          className={`py-2 px-2.5 text-xs font-bold rounded-lg border text-center cursor-pointer transition ${
                            bankType === 'deposit'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-500 font-extrabold ring-2 ring-emerald-300/30'
                              : 'bg-white text-gray-600 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          ব্যাংকে জমা (+)
                        </button>
                        <button
                          type="button"
                          onClick={() => setBankType('profit')}
                          className={`py-2 px-2.5 text-xs font-bold rounded-lg border text-center cursor-pointer transition ${
                            bankType === 'profit'
                              ? 'bg-amber-50 text-amber-900 border-amber-500 font-extrabold ring-2 ring-amber-300/30'
                              : 'bg-white text-gray-600 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          ব্যাংক প্রদত্ত লভ্যাংশ (+)
                        </button>
                        <button
                          type="button"
                          onClick={() => setBankType('withdraw')}
                          className={`py-2 px-2.5 text-xs font-bold rounded-lg border text-center cursor-pointer transition ${
                            bankType === 'withdraw'
                              ? 'bg-rose-50 text-rose-800 border-rose-500 font-extrabold ring-2 ring-rose-300/30'
                              : 'bg-white text-gray-600 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          ব্যাংক হতে উত্তোলন (-)
                        </button>
                      </div>
                      {bankType === 'profit' && (
                        <p className="mt-2 text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 font-medium leading-relaxed">
                          💡 ব্যাংক লভ্যাংশ সরাসরি ব্যাংকের ব্যালেন্স ও আয় খতিয়ানে যোগ হবে; উত্তোলন না করা পর্যন্ত হাতে নগদে দেখাবে না।
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1 font-sans">টাকার পরিমাণ (টাকা) *</label>
                        <input
                          type="text"
                          placeholder="উদাঃ ৫০০০০"
                          value={bankAmount}
                          onChange={(e) => setBankAmount(cleanAndConvertDigits(e.target.value))}
                          className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C6933A] font-bold font-sans"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1 font-sans">তারিখ *</label>
                        <input
                          type="date"
                          value={bankDate}
                          onChange={(e) => setBankDate(e.target.value)}
                          className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C6933A] font-bold font-sans"
                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1 font-sans">সময়কাল বিভাগ *</label>
                        <select
                          value={bankPeriod}
                          onChange={(e) => setBankPeriod(e.target.value as any)}
                          className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C6933A] bg-white font-sans font-bold"
                          required
                        >
                          <option value="since_12_march">{activePeriodLabels.sinceTitle}</option>
                          <option value="prior">{activePeriodLabels.priorTitle}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1 font-sans">মন্তব্য/নোট (ঐচ্ছিক)</label>
                        <input
                          type="text"
                          placeholder="উদাঃ সোনালী ব্যাংক ডিপিএস রেকারিং"
                          value={bankNote}
                          onChange={(e) => setBankNote(e.target.value)}
                          className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C6933A] font-sans"
                        />
                      </div>
                    </div>

                    <div className="pt-2 flex justify-end gap-2.5">
                      <button
                        type="button"
                        onClick={() => setIsPostingModalOpen(false)}
                        className="py-2 px-4 border border-stone-300 bg-white text-stone-600 rounded-lg text-xs font-bold cursor-pointer hover:bg-stone-50"
                      >
                        বন্ধ করুন
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="py-2 px-5 bg-[#0F213E] hover:bg-[#183259] text-white rounded-lg text-xs font-bold cursor-pointer flex items-center gap-1.5"
                      >
                        {isSubmitting ? 'পোস্ট হচ্ছে...' : 'ব্যাংক লেনদেন পোস্ট করুন'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Elegant Centered Success Confirmation Popup */}
      <AnimatePresence>
        {feedback && feedback.type === 'success' && (
          <div className="fixed inset-0 z-[100] bg-stone-900/50 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 15 }}
              className="bg-white rounded-2xl shadow-2xl p-6 max-w-sm w-full text-center border border-[#E2E7F0] flex flex-col items-center space-y-4"
            >
              <div className="h-16 w-16 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center animate-bounce shadow-sm">
                <CheckCircle2 className="h-10 w-10 text-emerald-600" />
              </div>
              <div className="space-y-2">
                <span className="text-[10px] uppercase bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full font-black tracking-wider font-sans">
                  পোস্টিং সফল হয়েছে 🔥
                </span>
                <p className="text-xs sm:text-sm font-bold text-slate-800 mt-2 font-sans leading-relaxed">
                  {feedback.text}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="w-full py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition-all shadow-md active:scale-95 cursor-pointer font-sans"
              >
                ঠিক আছে (OK)
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </motion.div>
  );
}
