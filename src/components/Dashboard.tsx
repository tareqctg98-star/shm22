import React, { useState } from 'react';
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
  ChevronDown
} from 'lucide-react';
import { FinancialSummary, formatBengaliCurrency, toBanglaNumber, getDigitalIdForMember, isBankProfitIncomeCategory } from '../utils';
import { Member, DepositTransaction, LoanTransaction, IncomeTransaction, ExpenseTransaction, BankTransaction, BANK_NAMES, PeriodType } from '../types';

interface DashboardProps {
  summary: FinancialSummary;
  members: Member[];
  deposits: DepositTransaction[];
  loans: LoanTransaction[];
  incomes: IncomeTransaction[];
  expenses: ExpenseTransaction[];
  selectedPeriod: 'all' | PeriodType;
  onPeriodChange?: (period: 'all' | PeriodType) => void;
  onNavigateToReports?: (subtab: 'statement' | 'comparison' | 'members_summary' | 'dual_period_savings') => void;
  onAddDeposit?: (dep: Omit<DepositTransaction, 'id'>) => Promise<void>;
  onAddLoan?: (loan: Omit<LoanTransaction, 'id'>) => Promise<void>;
  onAddIncome?: (inc: Omit<IncomeTransaction, 'id'>) => Promise<void>;
  onAddExpense?: (exp: Omit<ExpenseTransaction, 'id'>) => Promise<void>;
  onAddBankTransaction?: (tx: Omit<BankTransaction, 'id'>) => Promise<void>;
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
  selectedPeriod,
  onPeriodChange,
  onNavigateToReports,
  onAddDeposit,
  onAddLoan,
  onAddIncome,
  onAddExpense,
  onAddBankTransaction
}: DashboardProps) {
  const [isPeriodDropdownOpen, setIsPeriodDropdownOpen] = useState(false);

  // Translate period label
  const periodLabel = selectedPeriod === 'all' 
    ? 'যৌথ হিসাব (সব সময়কাল)' 
    : selectedPeriod === 'prior' 
    ? 'পুরাতন হিসাব (১২ মার্চ ২০২৫ এর পূর্বের)' 
    : 'নতুন হিসাব (১২ মার্চ ২০২৫ বা পরবর্তী)';

  const isAdmin = localStorage.getItem('sh_user_role') === 'admin';

  // Calculate some simple stats for the dashboard progress bars
  const totalInflow = summary.totalDeposits + summary.totalIncomes + summary.totalLoansRecovered;
  const totalOutflow = summary.totalReturns + summary.totalExpenses + summary.totalLoansGiven;
  const totalMemberDeposits = summary.totalDeposits - summary.totalReturns;

  const ratio = totalInflow + totalOutflow > 0 ? (totalInflow / (totalInflow + totalOutflow)) * 100 : 50;

  // Posting modal control & forms state
  const [isPostingModalOpen, setIsPostingModalOpen] = useState(false);
  const [quickPostType, setQuickPostType] = useState<'savings' | 'loan' | 'income_expense' | 'bank'>('savings');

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
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      {/* Real-time Header & Quick Action */}
      <div className="flex flex-row items-center justify-between pb-1">
        <div>
          <h2 className="text-xl font-black text-emerald-950 font-sans tracking-tight">ড্যাশবোর্ড ওভারভিউ</h2>
          <p className="text-xs text-stone-500 font-sans">{periodLabel}</p>
        </div>
        <div className="flex items-center gap-2">
          {/* Real-time Time Period Dropdown Selector */}
          <div className="relative">
            <button
              onClick={() => setIsPeriodDropdownOpen(!isPeriodDropdownOpen)}
              type="button"
              className="flex items-center justify-between gap-1.5 h-9 px-3 bg-white hover:bg-slate-50 text-slate-700 hover:text-emerald-955 rounded-full shadow-sm hover:shadow border border-slate-200/80 transition-all duration-200 active:scale-95 cursor-pointer"
              title="হিসাবের সময়কাল নির্বাচন"
            >
              <Calendar className="h-4 w-4 text-emerald-750" />
              <span className="text-xs font-extrabold font-sans hidden sm:inline">
                {selectedPeriod === 'all' ? 'যৌথ (সব সময়)' : selectedPeriod === 'prior' ? 'পুরাতন হিসাব' : 'নতুন হিসাব'}
              </span>
              <ChevronDown className={`h-3 w-3 text-slate-400 transition-transform duration-200 ${isPeriodDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {isPeriodDropdownOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setIsPeriodDropdownOpen(false)} />
                <div className="absolute right-0 mt-1.5 w-52 bg-white/95 backdrop-blur-md border border-slate-200 shadow-xl rounded-xl p-1 z-50 text-xs font-semibold text-slate-700 animate-in fade-in slide-in-from-top-2 duration-100">
                  {[
                    { id: 'all', label: 'যৌথ হিসাব (সব সময়)', desc: 'পুরাতন ও নতুন সব একত্রে' },
                    { id: 'prior', label: 'পুরাতন হিসাব', desc: '১২ মার্চ ২০২৫ এর পূর্বের' },
                    { id: 'since_12_march', label: 'নতুন হিসাব', desc: '১২ মার্চ ২০২৫ পরবর্তী' }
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
                            ? 'bg-amber-500/15 text-amber-955 font-bold border border-amber-500/10' 
                            : 'hover:bg-slate-50/80 text-slate-600 hover:text-slate-900 border border-transparent'
                        }`}
                      >
                        <span className="text-[11px] font-bold">{p.label}</span>
                        <span className="text-[9px] text-slate-400 font-normal">{p.desc}</span>
                      </button>
                    );
                  })}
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
              title="কুইক পোস্টিং"
              className="flex items-center justify-center h-9 w-9 bg-amber-500 hover:bg-amber-600 text-stone-950 rounded-full shadow-md transition-all duration-200 active:scale-95 cursor-pointer border border-amber-400 relative shrink-0"
            >
              <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-650"></span>
              </span>
              <Zap className="h-4 w-4 fill-amber-950/20" />
            </button>
          )}
        </div>
      </div>

      {/* Main KPI Stats Block (Redesigned as a beautiful 3-column layout) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Card 1: Hand Cash - Extremely crucial */}
        <div className="bg-white rounded-xl shadow-md border-t-4 border-emerald-600 p-5 flex flex-col justify-between hover:shadow-lg transition-transform hover:-translate-y-1 duration-200">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-emerald-900 font-sans">হাতে নগদ (ক্যাশ ইন হ্যান্ড)</span>
            <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-100">
              <Wallet className="h-5 w-5" />
            </div>
          </div>
          <div>
            <h3 className="text-2.5xl font-bold text-gray-900 tracking-tight font-sans">
              {formatBengaliCurrency(summary.endingCash)}
            </h3>
            {selectedPeriod === 'since_12_march' && (
              <div className="mt-2 text-xs text-gray-500 flex flex-col gap-0.5 border-t border-dashed border-slate-100 pt-2">
                <div>১২ মার্চের পূর্বে জের (Opening): <span className="font-semibold text-emerald-700">{formatBengaliCurrency(summary.openingCash)}</span></div>
                <div>চলতি সময়ের নিট প্রবাহ (Net): <span className="font-semibold">{formatBengaliCurrency(summary.endingCash - summary.openingCash)}</span></div>
              </div>
            )}
          </div>
        </div>

        {/* Card 2: Net Capital */}
        <div className="bg-white rounded-xl shadow-md border-t-4 border-amber-500 p-5 flex flex-col justify-between hover:shadow-lg transition-transform hover:-translate-y-1 duration-200">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-amber-900">সমিতির নীট মূলধন স্থিতি</span>
            <div className="p-2.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-100">
              <Landmark className="h-5 w-5" />
            </div>
          </div>
          <div>
            <h3 className="text-2.5xl font-bold text-gray-900 tracking-tight">
              {formatBengaliCurrency(summary.netCapital)}
            </h3>
          </div>
        </div>

        {/* Card 3: Loans Outstanding Balance */}
        <div className="bg-white rounded-xl shadow-md border-t-4 border-blue-600 p-5 flex flex-col justify-between hover:shadow-lg transition-transform hover:-translate-y-1 duration-200">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-blue-900">আউটস্ট্যান্ডিং ধার / ঋণ</span>
            <div className="p-2.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-100">
              <BookOpen className="h-5 w-5" />
            </div>
          </div>
          <div>
            <h3 className="text-2.5xl font-bold text-gray-900 tracking-tight">
              {formatBengaliCurrency(summary.outstandingLoans)}
            </h3>
            <div className="flex items-center justify-between mt-2 text-xs text-gray-500 border-t border-dashed border-slate-100 pt-2">
              <span>প্রদানকৃত ঋণ: <span className="font-semibold text-blue-800">{formatBengaliCurrency(summary.totalLoansGiven)}</span></span>
              <span>আদায়কৃত: <span className="font-semibold text-emerald-700">{formatBengaliCurrency(summary.totalLoansRecovered)}</span></span>
            </div>
          </div>
        </div>
      </div>



      {/* Cash Flow Visual ratio panel */}
      <div className="w-full bg-white rounded-xl shadow p-6 border border-emerald-100">
        <h3 className="text-lg font-bold text-gray-950 mb-4 flex items-center gap-2">
          <span className="h-3.5 w-3.5 bg-emerald-600 rounded-full inline-block"></span>
          সমিতির আর্থিক আগমন ও বহিগর্মন অনুপাত (টাকায়)
        </h3>
        
        <div className="space-y-4">
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-650">মোট সংগৃহীত তহবিল (আমানত + আয় + ঋণ আদায়)</span>
            <span className="font-bold text-emerald-750">{formatBengaliCurrency(totalInflow)}</span>
          </div>
          
          <div className="w-full bg-slate-100 h-6 rounded-full overflow-hidden flex shadow-inner">
            <div 
              className="bg-emerald-600 h-full flex items-center justify-center text-[10px] text-white font-bold transition-all duration-555" 
              style={{ width: `${ratio}%` }}
            >
              {ratio > 10 ? `${toBanglaNumber(Math.round(ratio))}% আগমন` : ''}
            </div>
            <div 
              className="bg-amber-500 h-full flex items-center justify-center text-[10px] text-white font-bold transition-all duration-555" 
              style={{ width: `${100 - ratio}%` }}
            >
              {100 - ratio > 10 ? `${toBanglaNumber(Math.round(100 - ratio))}% বহির্গমন` : ''}
            </div>
          </div>

          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-650">মোট ব্যবহৃত তহবিল (ফেরত + ব্যয় + ঋণ প্রদান)</span>
            <span className="font-bold text-amber-600">{formatBengaliCurrency(totalOutflow)}</span>
          </div>

          {/* Quick dashboard breakdown metrics */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6 pt-6 border-t border-slate-100">
            <div className="text-center p-3 rounded-lg bg-emerald-50 border border-emerald-100/50">
              <span className="text-xs text-gray-500 block">মোট সংগৃহীত আমানত</span>
              <span className="text-md font-bold text-emerald-950 block mt-1">{formatBengaliCurrency(summary.totalDeposits)}</span>
            </div>
            <div className="text-center p-3 rounded-lg bg-red-50 border border-red-100/50">
              <span className="text-xs text-gray-500 block">মোট আমানত ফেরত</span>
              <span className="text-md font-bold text-red-950 block mt-1">{formatBengaliCurrency(summary.totalReturns)}</span>
            </div>
            <div className="text-center p-3 rounded-lg bg-amber-50 border border-amber-100/50">
              <span className="text-xs text-gray-500 block">ব্যাংক জমা</span>
              <span className="text-md font-bold text-amber-950 block mt-1">{formatBengaliCurrency(summary.bankBalance)}</span>
            </div>
            <div className="text-center p-3 rounded-lg bg-blue-50 border border-blue-100/50">
              <span className="text-xs text-gray-500 block">সদস্য সঞ্চয় স্থিতি</span>
              <span className="text-md font-bold text-blue-950 block mt-1">{formatBengaliCurrency(totalMemberDeposits)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* QUICK POSTING OVERLAY / MODAL DIALOG */}
      <AnimatePresence>
        {isPostingModalOpen && (
          <div className="fixed inset-0 bg-stone-900/65 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0, y: 15 }}
              className="bg-white rounded-2xl shadow-2xl border border-emerald-150 w-full max-w-lg overflow-hidden flex flex-col"
            >
              {/* Header */}
              <div className="bg-gradient-to-r from-emerald-800 to-emerald-950 text-white px-5 py-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-1 px-1.5 bg-amber-400 rounded-lg text-emerald-950">
                    <Zap className="h-4.5 w-4.5 fill-current" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-[15px] font-sans">কুইক ট্রানজেকশন পোস্টিং</h3>
                    <p className="text-[10px] text-emerald-100 font-sans">১-ক্লিক পোস্টিং প্যানেল</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsPostingModalOpen(false)}
                  className="p-1 bg-white/10 hover:bg-white/20 text-white rounded-lg transition-colors cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Segmented Category Buttons - Compact */}
              <div className="p-4 border-b border-stone-100 bg-slate-50 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => { setFeedback(null); setQuickPostType('savings'); }}
                  className={`py-1.5 px-3 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    quickPostType === 'savings'
                      ? 'bg-emerald-700 text-white shadow-sm'
                      : 'bg-white text-stone-600 hover:bg-stone-100 border border-stone-250'
                  }`}
                >
                  <Wallet className="h-3.5 w-3.5" />
                  <span>সঞ্চয়</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setFeedback(null); setQuickPostType('loan'); }}
                  className={`py-1.5 px-3 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    quickPostType === 'loan'
                      ? 'bg-emerald-700 text-white shadow-sm'
                      : 'bg-white text-stone-600 hover:bg-stone-100 border border-stone-250'
                  }`}
                >
                  <Coins className="h-3.5 w-3.5" />
                  <span>ঋণ (ধার)</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setFeedback(null); setQuickPostType('income_expense'); setIncExpCategory('income'); }}
                  className={`py-1.5 px-3 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    quickPostType === 'income_expense' && incExpCategory === 'income'
                      ? 'bg-emerald-700 text-white shadow-sm'
                      : 'bg-white text-stone-600 hover:bg-stone-100 border border-stone-250'
                  }`}
                >
                  <ArrowUpRight className="h-3.5 w-3.5 text-emerald-650" />
                  <span>আয়</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setFeedback(null); setQuickPostType('income_expense'); setIncExpCategory('expense'); }}
                  className={`py-1.5 px-3 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    quickPostType === 'income_expense' && incExpCategory === 'expense'
                      ? 'bg-emerald-700 text-white shadow-sm'
                      : 'bg-white text-stone-600 hover:bg-stone-100 border border-stone-250'
                  }`}
                >
                  <ArrowDownRight className="h-3.5 w-3.5 text-red-650" />
                  <span>ব্যয়</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setFeedback(null); setQuickPostType('bank'); }}
                  className={`py-1.5 px-3 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    quickPostType === 'bank'
                      ? 'bg-emerald-700 text-white shadow-sm'
                      : 'bg-white text-stone-600 hover:bg-stone-100 border border-stone-250'
                  }`}
                >
                  <Building2 className="h-3.5 w-3.5" />
                  <span>ব্যাংক হিসাব</span>
                </button>
              </div>

              {/* Feedbacks Panel */}
              {feedback && (
                <div className={`p-3 px-5 text-stone-900 border-b flex items-center gap-2.5 text-xs font-semibold ${
                  feedback.type === 'success' 
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950' 
                    : 'bg-rose-50 border-rose-200 text-rose-950'
                }`}>
                  {feedback.type === 'success' ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-650 shrink-0" />
                  ) : (
                    <AlertCircle className="h-4 w-4 text-red-650 shrink-0" />
                  )}
                  <span>{feedback.text}</span>
                </div>
              )}

              {/* Form Body Scroll area */}
              <div className="p-5 max-h-[380px] overflow-y-auto">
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
                          <option value="since_12_march">১২ মার্চ ২০২৫ বা পরবর্তী (নতুন)</option>
                          <option value="prior">১২ মার্চ ২০২৫ এর পূর্বের (পুরাতন)</option>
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
                        className="py-2 px-4 border border-stone-250 bg-white text-stone-600 rounded-lg text-xs font-bold cursor-pointer hover:bg-stone-50"
                      >
                        বন্ধ করুন
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="py-2 px-5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold cursor-pointer flex items-center gap-1.5"
                      >
                        {isSubmitting ? 'পোস্ট হচ্ছে...' : 'জমা পোস্টিং করুন'}
                      </button>
                    </div>
                  </form>
                )}

                {quickPostType === 'loan' && (
                  <form onSubmit={handleLoanSubmit} className="space-y-4">
                    <div>
                      <label className="block text-[11px] font-bold text-gray-750 mb-1 font-sans">সদস্য নির্বাচন করুন *</label>
                      <select
                        value={loanMemberId}
                        onChange={(e) => setLoanMemberId(e.target.value)}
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
                      <label className="block text-[11px] font-bold text-gray-750 mb-1 font-sans">ধার লেনদেনের ধরণ *</label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setLoanType('give')}
                          className={`py-2 px-3 text-xs font-bold rounded-lg border text-center cursor-pointer transition ${
                            loanType === 'give'
                              ? 'bg-rose-50 text-rose-800 border-rose-500 font-extrabold ring-2 ring-rose-300/30'
                              : 'bg-white text-gray-600 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          ঋণ বিতরণ করা (Disburse)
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
                          ঋণ ফেরত আদায় (Recovery)
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[11px] font-bold text-gray-750 mb-1 font-sans">টাকার পরিমাণ (টাকা) *</label>
                        <input
                          type="text"
                          placeholder="উদাঃ ৫০০০"
                          value={loanAmount}
                          onChange={(e) => setLoanAmount(cleanAndConvertDigits(e.target.value))}
                          className="w-full text-xs p-2.5 border border-slate-350 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-555 font-bold font-sans"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-gray-750 mb-1 font-sans">তারিখ *</label>
                        <input
                          type="date"
                          value={loanDate}
                          onChange={(e) => setLoanDate(e.target.value)}
                          className="w-full text-xs p-2 border border-slate-350 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-555 font-bold font-sans"
                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[11px] font-bold text-gray-750 mb-1 font-sans">সময়কাল বিভাগ *</label>
                        <select
                          value={loanPeriod}
                          onChange={(e) => setLoanPeriod(e.target.value as any)}
                          className="w-full text-xs p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-555 bg-white font-sans font-bold"
                          required
                        >
                          <option value="since_12_march">১২ মার্চ ২০২৫ বা পরবর্তী (নতুন)</option>
                          <option value="prior">১২ মার্চ ২০২৫ এর পূর্বের (পুরাতন)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-gray-750 mb-1 font-sans">মন্তব্য/নোট (ঐচ্ছিক)</label>
                        <input
                          type="text"
                          placeholder="উদাঃ চলতি মাসের লোন"
                          value={loanNote}
                          onChange={(e) => setLoanNote(e.target.value)}
                          className="w-full text-xs p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-555 font-sans"
                        />
                      </div>
                    </div>

                    <div className="pt-2 flex justify-end gap-2.5">
                      <button
                        type="button"
                        onClick={() => setIsPostingModalOpen(false)}
                        className="py-2 px-4 border border-stone-250 bg-white text-stone-600 rounded-lg text-xs font-bold cursor-pointer hover:bg-stone-50"
                      >
                        বন্ধ করুন
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="py-2 px-5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold cursor-pointer flex items-center gap-1.5"
                      >
                        {isSubmitting ? 'পোস্ট হচ্ছে...' : 'ঋণ সংযোজন পোস্টিং'}
                      </button>
                    </div>
                  </form>
                )}

                {quickPostType === 'income_expense' && (
                  <form onSubmit={handleIncExpSubmit} className="space-y-4">
                    <div>
                      <label className="block text-[11px] font-bold text-gray-750 mb-1 font-sans">পরিচালন খাত বা বিবরণ *</label>
                      <input
                        type="text"
                        placeholder={incExpCategory === 'income' ? 'উদাঃ নতুন ফরম বিক্রয় ফি' : 'উদাঃ চা-নাস্তা খরচ'}
                        value={incExpSource}
                        onChange={(e) => setIncExpSource(e.target.value)}
                        className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-555 font-semibold text-emerald-950 font-sans"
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
                              className="w-full text-xs p-2 border border-amber-300 rounded-lg bg-white text-emerald-950 font-sans font-bold"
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
                        <label className="block text-[11px] font-bold text-gray-750 mb-1 font-sans">টাকার পরিমাণ (টাকা) *</label>
                        <input
                          type="text"
                          placeholder="উদাঃ ২৫০"
                          value={incExpAmount}
                          onChange={(e) => setIncExpAmount(cleanAndConvertDigits(e.target.value))}
                          className="w-full text-xs p-2.5 border border-slate-350 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-555 font-bold font-sans"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-gray-750 mb-1 font-sans">তারিখ *</label>
                        <input
                          type="date"
                          value={incExpDate}
                          onChange={(e) => setIncExpDate(e.target.value)}
                          className="w-full text-xs p-2 border border-slate-350 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-555 font-bold font-sans"
                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[11px] font-bold text-gray-750 mb-1 font-sans">সময়কাল বিভাগ *</label>
                        <select
                          value={incExpPeriod}
                          onChange={(e) => setIncExpPeriod(e.target.value as any)}
                          className="w-full text-xs p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-555 bg-white font-sans font-bold"
                          required
                        >
                          <option value="since_12_march">১২ মার্চ ২০২৫ বা পরবর্তী (নতুন)</option>
                          <option value="prior">১২ মার্চ ২০২৫ এর পূর্বের (পুরাতন)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-gray-750 mb-1 font-sans">অতিরিক্ত তথ্য (ঐচ্ছিক)</label>
                        <input
                          type="text"
                          placeholder="উদাঃ চালান নং ১২০"
                          value={incExpNote}
                          onChange={(e) => setIncExpNote(e.target.value)}
                          className="w-full text-xs p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-555 font-sans"
                        />
                      </div>
                    </div>

                    <div className="pt-2 flex justify-end gap-2.5">
                      <button
                        type="button"
                        onClick={() => setIsPostingModalOpen(false)}
                        className="py-2 px-4 border border-stone-250 bg-white text-stone-600 rounded-lg text-xs font-bold cursor-pointer hover:bg-stone-50"
                      >
                        বন্ধ করুন
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className={`py-2 px-5 text-white rounded-lg text-xs font-bold cursor-pointer flex items-center gap-1.5 ${
                          incExpCategory === 'income' ? 'bg-emerald-850 hover:bg-emerald-950' : 'bg-red-700 hover:bg-red-800'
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
                      <label className="block text-[11px] font-bold text-gray-750 mb-1 font-sans">ব্যাংক নির্বাচন করুন *</label>
                      <select
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        className="w-full text-xs p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-555 bg-white text-emerald-950 font-sans font-bold"
                        required
                      >
                        {BANK_NAMES.map(name => (
                          <option key={name} value={name}>{name}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-gray-750 mb-1 font-sans">ব্যাংক লেনদেনের ধরণ *</label>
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
                        <label className="block text-[11px] font-bold text-gray-750 mb-1 font-sans">টাকার পরিমাণ (টাকা) *</label>
                        <input
                          type="text"
                          placeholder="উদাঃ ৫০০০০"
                          value={bankAmount}
                          onChange={(e) => setBankAmount(cleanAndConvertDigits(e.target.value))}
                          className="w-full text-xs p-2.5 border border-slate-350 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-555 font-bold font-sans"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-gray-750 mb-1 font-sans">তারিখ *</label>
                        <input
                          type="date"
                          value={bankDate}
                          onChange={(e) => setBankDate(e.target.value)}
                          className="w-full text-xs p-2 border border-slate-350 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-555 font-bold font-sans"
                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[11px] font-bold text-gray-750 mb-1 font-sans">সময়কাল বিভাগ *</label>
                        <select
                          value={bankPeriod}
                          onChange={(e) => setBankPeriod(e.target.value as any)}
                          className="w-full text-xs p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-555 bg-white font-sans font-bold"
                          required
                        >
                          <option value="since_12_march">১২ মার্চ ২০২৫ বা পরবর্তী (নতুন)</option>
                          <option value="prior">১২ মার্চ ২০২৫ এর পূর্বের (পুরাতন)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-gray-750 mb-1 font-sans">মন্তব্য/নোট (ঐচ্ছিক)</label>
                        <input
                          type="text"
                          placeholder="উদাঃ সোনালী ব্যাংক ডিপিএস রেকারিং"
                          value={bankNote}
                          onChange={(e) => setBankNote(e.target.value)}
                          className="w-full text-xs p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-555 font-sans"
                        />
                      </div>
                    </div>

                    <div className="pt-2 flex justify-end gap-2.5">
                      <button
                        type="button"
                        onClick={() => setIsPostingModalOpen(false)}
                        className="py-2 px-4 border border-stone-250 bg-white text-stone-600 rounded-lg text-xs font-bold cursor-pointer hover:bg-stone-50"
                      >
                        বন্ধ করুন
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="py-2 px-5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold cursor-pointer flex items-center gap-1.5"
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
              className="bg-white rounded-2xl shadow-2xl p-6 max-w-sm w-full text-center border border-emerald-150 flex flex-col items-center space-y-4"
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
