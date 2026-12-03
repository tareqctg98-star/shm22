import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Building, 
  CheckCircle2,
  PlusCircle, 
  HelpCircle, 
  ArrowUpRight, 
  ArrowDownRight, 
  Landmark, 
  ListOrdered,
  History,
  Printer,
  Image
} from 'lucide-react';
import { BankTransaction, IncomeTransaction, BANK_NAMES, PeriodType } from '../types';
import { formatBengaliCurrency, calculateBankSpecificBalances, toBanglaNumber, downloadElementAsImage, isUnlinkedBankProfitIncome } from '../utils';

interface BankProps {
  bankTransactions: BankTransaction[];
  incomes?: IncomeTransaction[];
  onAddBankTransaction: (tx: Omit<BankTransaction, 'id'>) => Promise<void> | void;
  selectedPeriod: 'all' | PeriodType;
  userRole?: 'admin' | 'member' | null;
}

const cleanAndConvertDigits = (val: string) => {
  const banglaDigits = {'০':'0','১':'1','২':'2','৩':'3','৪':'4','৫':'5','৬':'6','৭':'7','৮':'8','৯':'9'};
  let cleaned = val.replace(/[০-৯]/g, (match) => banglaDigits[match as keyof typeof banglaDigits] || match);
  cleaned = cleaned.replace(/[^0-9.]/g, '');
  return cleaned;
};

export default function Bank({
  bankTransactions,
  incomes = [],
  onAddBankTransaction,
  selectedPeriod,
  userRole
}: BankProps) {
  const isAdmin = userRole ? userRole === 'admin' : localStorage.getItem('sh_user_role') === 'admin';

  const [logoUrl, setLogoUrl] = useState<string>("/icon.svg");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const cachedLogo = localStorage.getItem("sh_custom_logo");
      if (cachedLogo) {
        setLogoUrl(cachedLogo);
      }
    }
  }, []);

  const renderReportHeader = (title: string, subtitle?: string) => {
    return (
      <div className="border-b-2 border-emerald-800 pb-5 mb-6 flex flex-col items-center text-center">
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-3 w-full">
          {logoUrl && (
            <img
              src={logoUrl}
              alt="Logo"
              className="h-16 w-16 object-contain rounded-lg shrink-0 bg-[#fdfdfd] p-1 border border-stone-200"
              referrerPolicy="no-referrer"
            />
          )}
          <div className="text-center sm:text-left">
            <h2 className="text-xl md:text-2xl font-black text-emerald-950 leading-tight font-sans">
              অধ্যক্ষ ছৈয়দ শামশুল হুদা(রাঃ) স্মৃতি সংসদ
            </h2>
            <p className="text-xs text-stone-550 font-bold font-sans mt-0.5">
              সোনারগাঁও, ধামাইর হাট, রাঙ্গuনিয়া, চট্টগ্রাম।
            </p>
          </div>
        </div>
        <div className="w-full flex flex-col sm:flex-row sm:items-center sm:justify-between border-t border-dashed border-stone-300 pt-3 mt-1 text-[11px] text-stone-550 font-sans font-bold px-2 gap-2">
          <span className="text-stone-700">
            বিবরণী: <strong className="text-emerald-900 font-extrabold">{title}</strong>
            {subtitle && <span className="text-stone-500 font-medium ml-1">({subtitle})</span>}
          </span>
          <span className="text-stone-700">
            মুদ্রণ তারিখ: {toBanglaNumber(new Date().toLocaleDateString("bn-BD"))}
          </span>
        </div>
      </div>
    );
  };

  // Form states
  const [bankName, setBankName] = useState(BANK_NAMES[0]);
  const [txType, setTxType] = useState<'deposit' | 'withdraw' | 'profit'>('deposit');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [period, setPeriod] = useState<PeriodType>('since_12_march');
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Compute balance for ALL 10 banks dynamically (includes deposits + profits - withdrawals)
  const bankSpecificBalances = calculateBankSpecificBalances(bankTransactions);
  const selectedBankBalance = bankSpecificBalances[bankName] || 0;

  // Filter listings based on main selected period
  const filteredTransactions = bankTransactions.filter(t => {
    if (selectedPeriod === 'all') return true;
    return t.period === selectedPeriod;
  });

  const bankProfitIncomeIds = new Set(
    bankTransactions.filter(b => b.type === 'profit').map(b => `inc-${b.id}`)
  );
  const unlinkedBankProfitIncomes = incomes.filter(inc => {
    if (selectedPeriod !== 'all' && inc.period !== selectedPeriod) return false;
    return isUnlinkedBankProfitIncome(inc, bankProfitIncomeIds);
  });

  // Calculate total bank stats for target period filter
  const totalDeposited = filteredTransactions
    .filter(t => t.type === 'deposit')
    .reduce((sum, item) => sum + item.amount, 0);

  const totalProfit =
    filteredTransactions
      .filter(t => t.type === 'profit')
      .reduce((sum, item) => sum + item.amount, 0) +
    unlinkedBankProfitIncomes.reduce((sum, item) => sum + item.amount, 0);

  const totalWithdrawn = filteredTransactions
    .filter(t => t.type === 'withdraw')
    .reduce((sum, item) => sum + item.amount, 0);

  const netPeriodBankBalance = totalDeposited + totalProfit - totalWithdrawn;

  const displayBankRows = [
    ...filteredTransactions.map(t => ({ ...t, isFromIncomeLedger: false })),
    ...unlinkedBankProfitIncomes.map(inc => ({
      id: inc.id,
      bankName: inc.note && inc.note.trim() && inc.note !== 'সাধারণ আয় পোস্টিং' ? inc.note : 'ব্যাংক (আয় খতিয়ান হতে)',
      type: 'profit' as const,
      amount: inc.amount,
      date: inc.date,
      period: inc.period,
      note: inc.category,
      isFromIncomeLedger: true
    }))
  ].sort((a, b) => b.date.localeCompare(a.date));

  const triggerNotification = (message: string, type: 'success' | 'error') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 4000);
  };

  const handlePostBank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!bankName) {
      triggerNotification('অনুগ্রহ করে একটি ব্যাংক অ্যাকাউন্ট নির্বাচন করুন।', 'error');
      return;
    }
    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) {
      triggerNotification('সঠিক টাকার অঙ্ক প্রদান করুন।', 'error');
      return;
    }

    const defaultNote =
      txType === 'deposit'
        ? 'ব্যাংক হিসাবে টাকা জমা'
        : txType === 'profit'
        ? 'ব্যাংক প্রদত্ত লভ্যাংশ'
        : 'ব্যাংক হিসাব থেকে ক্যাশ উত্তোলন';

    setIsSubmitting(true);
    try {
      await onAddBankTransaction({
        bankName,
        type: txType,
        amount: amt,
        date,
        period,
        note: (note.trim() || defaultNote).slice(0, 500)
      });

      // Reset Form
      setAmount('');
      setNote('');
      triggerNotification(
        txType === 'deposit'
          ? 'ব্যাংকে আমানত জমা পোস্টিং হয়েছে!'
          : txType === 'profit'
          ? 'ব্যাংক প্রদত্ত লভ্যাংশ সফলভাবে ব্যাংক ও আয়-ব্যয় খতিয়ানে পোস্টিং হয়েছে!'
          : 'ব্যাংক থেকে ক্যাশ উত্তোলন পোস্টিং হয়েছে!',
        'success'
      );
    } catch (err) {
      console.error('Failed to post bank transaction:', err);
      triggerNotification('ব্যাংক লেনদেন সংরক্ষণ করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Toast Notification for errors, Centered confirmation popup for successes */}
      <AnimatePresence>
        {notification && notification.type === 'error' && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-4 right-4 z-50 px-5 py-3.5 rounded-xl shadow-lg border text-sm font-semibold flex items-center gap-3 bg-red-50 border-red-300 text-red-800"
          >
            <span className="h-2 w-2 rounded-full bg-current animate-ping"></span>
            <span>{notification.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Elegant Centered Success Confirmation Popup */}
      <AnimatePresence>
        {notification && notification.type === 'success' && (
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
                  {notification.message}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNotification(null)}
                className="w-full py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition-all shadow-md active:scale-95 cursor-pointer font-sans"
              >
                ঠিক আছে (OK)
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Top Bank KPI Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 print:hidden">
        <div className="bg-white rounded-xl shadow p-5 border-l-4 border-emerald-600">
          <span className="text-xs text-slate-500 block">চলতি ব্যাংক তহবিল জমা (+)</span>
          <span className="text-xl font-bold text-emerald-700 block mt-2 font-mono">{formatBengaliCurrency(totalDeposited)}</span>
          <span className="text-[10px] text-gray-500 mt-1 block">নির্ধারিত মেয়াদে মোট ক্যাশ থেকে ব্যাংক ডিপোজিট।</span>
        </div>
        <div className="bg-white rounded-xl shadow p-5 border-l-4 border-amber-500">
          <span className="text-xs text-slate-500 block">ব্যাংক প্রদত্ত লভ্যাংশ (+)</span>
          <span className="text-xl font-bold text-amber-700 block mt-2 font-mono">{formatBengaliCurrency(totalProfit)}</span>
          <span className="text-[10px] text-gray-500 mt-1 block">ব্যাংক থেকে প্রাপ্ত মুনাফা (আয় খতিয়ানে যুক্ত)।</span>
        </div>
        <div className="bg-white rounded-xl shadow p-5 border-l-4 border-red-500">
          <span className="text-xs text-slate-500 block">চলতি ব্যাংক তহবিল উত্তোলন (-)</span>
          <span className="text-xl font-bold text-red-600 block mt-2 font-mono">{formatBengaliCurrency(totalWithdrawn)}</span>
          <span className="text-[10px] text-gray-500 mt-1 block">নির্ধারিত মেয়াদে মোট ব্যাংক থেকে ক্যাশ উইথড্র।</span>
        </div>
        <div className="bg-gradient-to-r from-emerald-50 to-green-50 rounded-xl shadow p-5 border-l-4 border-emerald-800">
          <span className="text-xs text-emerald-900 font-bold block">ব্যাংক নিট ব্যালেন্স</span>
          <span className="text-xl font-extrabold text-emerald-950 block mt-2 font-mono">{formatBengaliCurrency(netPeriodBankBalance)}</span>
          <span className="text-[10px] text-emerald-850 mt-1 block">জমা + ব্যাংক লভ্যাংশ - উত্তোলন।</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Section: Bank Postings Form (5 rows/cols on desktop) */}
        {isAdmin && (
          <div className="lg:col-span-5 bg-white rounded-xl shadow border border-emerald-100 p-5 self-start print:hidden">
          <h3 className="text-md md:text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
            <Landmark className="h-5 w-5 text-emerald-700" />
            ব্যাংক জমা, উত্তোলন ও লভ্যাংশ পোস্টিং
          </h3>

          <form onSubmit={handlePostBank} className="space-y-4">
            
            {/* Transaction Type: deposit vs profit vs withdraw */}
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1">লেনদেনের ধরন *</label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setTxType('deposit')}
                  className={`py-2 px-2.5 rounded-lg text-xs font-bold transition-all border cursor-pointer ${
                    txType === 'deposit' 
                      ? 'bg-emerald-600 border-emerald-700 text-white shadow-sm' 
                      : 'bg-emerald-50 text-emerald-800 border-emerald-100 hover:bg-emerald-100'
                  }`}
                >
                  ব্যাংকে জমা (+)
                </button>
                <button
                  type="button"
                  onClick={() => setTxType('profit')}
                  className={`py-2 px-2.5 rounded-lg text-xs font-bold transition-all border cursor-pointer ${
                    txType === 'profit' 
                      ? 'bg-amber-600 border-amber-700 text-white shadow-sm' 
                      : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
                  }`}
                >
                  ব্যাংক প্রদত্ত লভ্যাংশ (+)
                </button>
                <button
                  type="button"
                  onClick={() => setTxType('withdraw')}
                  className={`py-2 px-2.5 rounded-lg text-xs font-bold transition-all border cursor-pointer ${
                    txType === 'withdraw' 
                      ? 'bg-red-600 border-red-700 text-white shadow-sm' 
                      : 'bg-red-50 text-red-800 border-red-100 hover:bg-red-100'
                  }`}
                >
                  ব্যাংক থেকে উত্তোলন (-)
                </button>
              </div>
              {txType === 'profit' && (
                <p className="mt-2 text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 font-medium leading-relaxed">
                  💡 ব্যাংক প্রদত্ত লভ্যাংশ পোস্টিং দিলে এটি সংশ্লিষ্ট ব্যাংকের ব্যালেন্স ও <strong>আয় ও ব্যয়</strong> খতিয়ানে যুক্ত হবে; তবে ব্যাংক থেকে উত্তোলন না করা পর্যন্ত <strong>হাতে নগদে</strong> দেখানো হবে না।
                </p>
              )}
            </div>

            {/* Bank dropdown selection */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-gray-750 block">ব্যাংকের নাম *</label>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono">
                  বর্তমান ব্যালেন্স: {formatBengaliCurrency(selectedBankBalance)}
                </span>
              </div>
              <select
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                className="w-full text-xs px-3 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-slate-50 font-bold"
              >
                {BANK_NAMES.map((name, idx) => (
                  <option key={idx} value={name}>{name}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {/* Amount */}
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1">টাকার পরিমাণ *</label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  placeholder="উদাঃ ৫০০০০"
                  value={amount}
                  onChange={(e) => setAmount(cleanAndConvertDigits(e.target.value))}
                  className="w-full text-xs font-sans px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                />
              </div>

              {/* Date */}
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1">লেনদেনের তারিখ *</label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full text-xs font-sans px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-slate-50"
                />
              </div>
            </div>

            {/* Requirement 7 Separator Options */}
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1">হিসাব বিভাজন ক্যাটাগরি *</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPeriod('since_12_march')}
                  className={`py-2 px-2.5 rounded-lg text-xs font-semibold transition-all border flex flex-col items-center justify-center cursor-pointer ${
                    period === 'since_12_march' 
                      ? 'bg-amber-100 border-amber-400 text-amber-950 font-bold' 
                      : 'bg-stone-50 text-stone-600 border-stone-200'
                  }`}
                >
                  <span className="text-[10px] leading-tight">১২ মার্চ থেকে</span>
                  <span className="text-[8px] opacity-80 leading-tight">নতুন হিসাব</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPeriod('prior')}
                  className={`py-2 px-2.5 rounded-lg text-xs font-semibold transition-all border flex flex-col items-center justify-center cursor-pointer ${
                    period === 'prior' 
                      ? 'bg-amber-100 border-amber-400 text-amber-950 font-bold' 
                      : 'bg-stone-50 text-stone-600 border-stone-200'
                  }`}
                >
                  <span className="text-[10px] leading-tight">পুরাতন হিসাব</span>
                  <span className="text-[8px] opacity-80 leading-tight">১২ মার্চের পূর্বের</span>
                </button>
              </div>
            </div>

            {/* Note Memo */}
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1">সংক্ষিপ্ত বিবরণ/নোট</label>
              <input
                type="text"
                placeholder={txType === 'profit' ? 'উদাঃ পূবালী ব্যাংক ষাণ্মাসিক লভ্যাংশ প্রদান' : 'উদাঃ পূবালী ব্যাংক সঞ্চয়ী রসিদ ১০৫'}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-slate-50"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 disabled:opacity-60 border-b-2 border-emerald-950 text-xs font-bold text-white shadow-md flex items-center justify-center gap-2 cursor-pointer"
            >
              {isSubmitting ? 'সংরক্ষণ হচ্ছে...' : txType === 'profit' ? 'ব্যাংক লভ্যাংশ সাবমিট করুন' : 'ব্যাংক লেনদেন সাবমিট করুন'}
            </button>
          </form>
        </div>
        )}

        {/* Right Section: Transaction History Logs */}
        <div className={`${isAdmin ? 'lg:col-span-7' : 'lg:col-span-12'} space-y-6 print:col-span-12 print:w-full`}>
          
          {/* Table history logs filtered */}
          <div id="bank-report-container" className="bg-white rounded-xl shadow border border-emerald-100 p-5 print:shadow-none print:border-none print:p-0">
            
            {renderReportHeader(
              "ব্যাংক হিসাব বিবরণী খতিয়ান (ব্যাংকিং রেকর্ড বুক)",
              `মেয়াদকাল বিভাগ: ${selectedPeriod === 'all' ? 'সকল সময়কাল' : selectedPeriod === 'since_12_march' ? '১২ মার্চ হতে' : 'পুরাতন হিসেব খাতা'}`
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 mb-6 print-hide">
              <span className="flex items-center gap-1.5 text-sm font-bold text-gray-955">
                <History className="h-4.5 w-4.5 text-emerald-600" />
                <span>ব্যাংকিং লেনদেনের বিবরণী বহী</span>
                <span className="text-[10px] bg-slate-100 py-0.5 px-2.5 rounded-full font-sans font-semibold text-slate-600">
                  মোট ট্রানজেকশন: {toBanglaNumber(displayBankRows.length)} টি
                </span>
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="py-1.5 px-2.5 rounded bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer shadow-sm active:scale-95"
                >
                  <Printer className="h-3 w-3" />
                  <span>প্রিন্ট করুন</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadElementAsImage("bank-report-container", "ব্যাংক_হিসাব_খতিয়ান_রিপোর্ট")}
                  className="py-1.5 px-2.5 rounded bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer shadow-sm active:scale-95"
                >
                  <Image className="h-3 w-3" />
                  <span>ছবি ডাউনলোড (PNG)</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-stone-100 bg-slate-50 text-[10px] text-slate-500 font-semibold">
                    <th className="py-2.5 px-2">তারিখ</th>
                    <th className="py-2.5 px-2">ব্যাংক হিসাবের বিবরণ</th>
                    <th className="py-2.5 px-2 text-center">লেনদেন ও বিভাজক</th>
                    <th className="py-2.5 px-2 text-right">নগদ জমা (+)</th>
                    <th className="py-2.5 px-2 text-right">ব্যাংক লভ্যাংশ (+)</th>
                    <th className="py-2.5 px-2 text-right">নগদ উত্তোলন (-)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {displayBankRows.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-stone-400 font-light text-stone-500">
                        এই মেয়াদের উপযুক্ত কোনো ব্যাংক ট্রানজেকশন মেলেনি!
                      </td>
                    </tr>
                  ) : (
                    displayBankRows.map((t) => (
                        <tr key={t.id} className="hover:bg-amber-50/10 transition-all">
                          <td className="py-2.5 px-2 font-sans text-[11px] text-slate-650 whitespace-nowrap">{toBanglaNumber(t.date)}</td>
                          <td className="py-2.5 px-2">
                            <span className="font-bold block w-[150px] truncate">{t.bankName}</span>
                            <span className="text-[9px] text-stone-400 font-sans block max-w-[150px] truncate">{t.note}</span>
                          </td>
                          <td className="py-2.5 px-2 text-center">
                            <div className="flex flex-col gap-0.5 items-center">
                              <span className={`inline-block px-2 py-0.5 rounded text-[9px] font-bold ${
                                t.type === 'deposit' 
                                  ? 'bg-emerald-50 text-emerald-800' 
                                  : t.type === 'profit'
                                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                  : 'bg-red-50 text-red-800'
                              }`}>
                                {t.type === 'deposit' ? 'জমা' : t.type === 'profit' ? 'লভ্যাংশ' : 'উত্তোলন'}
                              </span>
                              <span className="text-[8px] text-stone-400">
                                {t.period === 'since_12_march' ? '১২ মার্চ থেকে' : 'পুরাতন জমার খাতা'}
                              </span>
                            </div>
                          </td>
                          <td className="py-2.5 px-2 text-right font-bold text-emerald-700 font-sans">
                            {t.type === 'deposit' ? formatBengaliCurrency(t.amount) : '—'}
                          </td>
                          <td className="py-2.5 px-2 text-right font-bold text-amber-700 font-sans">
                            {t.type === 'profit' ? formatBengaliCurrency(t.amount) : '—'}
                          </td>
                          <td className="py-2.5 px-2 text-right font-bold text-red-600 font-sans">
                            {t.type === 'withdraw' ? formatBengaliCurrency(t.amount) : '—'}
                          </td>
                        </tr>
                      ))
                  )}
                </tbody>
                <tfoot>
                  <tr className="border-t border-stone-300 font-bold bg-slate-100 text-[11px] text-slate-800">
                    <td colSpan={3} className="py-2.5 px-2 text-right font-bold">সর্বমোট হিসাব:</td>
                    <td className="py-2.5 px-2 text-right font-mono font-bold text-emerald-800">
                      {formatBengaliCurrency(totalDeposited)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono font-bold text-amber-800">
                      {formatBengaliCurrency(totalProfit)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono font-bold text-red-650">
                      {formatBengaliCurrency(totalWithdrawn)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Print Only Signatures */}
            <div className="hidden print:flex justify-between mt-12 px-4 text-[10px] font-bold font-sans">
              <div className="text-center w-36 border-t border-dashed border-stone-400 pt-2 text-stone-600 font-bold">ক্যাশিয়ার স্বাক্ষর</div>
              <div className="text-center w-36 border-t border-dashed border-stone-400 pt-2 text-stone-600 font-bold">নিরীক্ষক স্বাক্ষর</div>
              <div className="text-center w-36 border-t border-dashed border-stone-400 pt-2 text-stone-600 font-bold">সভাপতি/সম্পাদক</div>
            </div>

          </div>

        </div>

      </div>

    </div>
  );
}
