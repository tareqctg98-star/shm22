import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  TrendingUp, 
  TrendingDown, 
  PlusCircle, 
  History, 
  DollarSign, 
  Calendar,
  AlertTriangle,
  Edit,
  Trash2,
  X,
  Printer,
  CheckCircle2,
  Image
} from 'lucide-react';
import { IncomeTransaction, ExpenseTransaction, BankTransaction, BANK_NAMES, PeriodType } from '../types';
import { formatBengaliCurrency, toBanglaNumber, downloadElementAsImage, isBankProfitIncomeCategory } from '../utils';

interface TransactionsProps {
  incomes: IncomeTransaction[];
  expenses: ExpenseTransaction[];
  onAddIncome: (inc: Omit<IncomeTransaction, 'id'>) => void;
  onAddExpense: (exp: Omit<ExpenseTransaction, 'id'>) => void;
  onAddBankTransaction?: (tx: Omit<BankTransaction, 'id'>) => Promise<void> | void;
  onUpdateIncome: (id: string, updated: Partial<IncomeTransaction>) => void;
  onDeleteIncome: (id: string) => void;
  onUpdateExpense: (id: string, updated: Partial<ExpenseTransaction>) => void;
  onDeleteExpense: (id: string) => void;
  selectedPeriod: 'all' | PeriodType;
  userRole?: 'admin' | 'member' | null;
}

const cleanAndConvertDigits = (val: string) => {
  const banglaDigits = {'০':'0','১':'1','২':'2','৩':'3','৪':'4','৫':'5','৬':'6','৭':'7','৮':'8','৯':'9'};
  let cleaned = val.replace(/[০-৯]/g, (match) => banglaDigits[match as keyof typeof banglaDigits] || match);
  cleaned = cleaned.replace(/[^0-9.]/g, '');
  return cleaned;
};

export default function Transactions({
  incomes,
  expenses,
  onAddIncome,
  onAddExpense,
  onAddBankTransaction,
  onUpdateIncome,
  onDeleteIncome,
  onUpdateExpense,
  onDeleteExpense,
  selectedPeriod,
  userRole
}: TransactionsProps) {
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

  // Local UI tab
  const [activeTab, setActiveTab] = useState<'income' | 'expense'>('income');

  // Edit & Delete interactive state
  const [editingIncome, setEditingIncome] = useState<IncomeTransaction | null>(null);
  const [deleteIncomeItem, setDeleteIncomeItem] = useState<IncomeTransaction | null>(null);

  const [editingExpense, setEditingExpense] = useState<ExpenseTransaction | null>(null);
  const [deleteExpenseItem, setDeleteExpenseItem] = useState<ExpenseTransaction | null>(null);

  // Edit fields state
  const [editIncCategory, setEditIncCategory] = useState('');
  const [editIncAmount, setEditIncAmount] = useState('');
  const [editIncDate, setEditIncDate] = useState('');
  const [editIncPeriod, setEditIncPeriod] = useState<PeriodType>('since_12_march');
  const [editIncNote, setEditIncNote] = useState('');

  const [editExpCategory, setEditExpCategory] = useState('');
  const [editExpAmount, setEditExpAmount] = useState('');
  const [editExpDate, setEditExpDate] = useState('');
  const [editExpPeriod, setEditExpPeriod] = useState<PeriodType>('since_12_march');
  const [editExpNote, setEditExpNote] = useState('');

  const handleStartEditIncome = (inc: IncomeTransaction) => {
    setEditingIncome(inc);
    setEditIncCategory(inc.category);
    setEditIncAmount(inc.amount.toString());
    setEditIncDate(inc.date);
    setEditIncPeriod(inc.period);
    setEditIncNote(inc.note);
  };

  const handleStartEditExpense = (exp: ExpenseTransaction) => {
    setEditingExpense(exp);
    setEditExpCategory(exp.category);
    setEditExpAmount(exp.amount.toString());
    setEditExpDate(exp.date);
    setEditExpPeriod(exp.period);
    setEditExpNote(exp.note);
  };

  const handleSaveEditIncome = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingIncome) return;
    if (!editIncCategory.trim()) {
      triggerNotification('অনুগ্রহ করে হিসাব ক্যাটাগরি খাত নির্বাচন করুন বা লিখুন।', 'error');
      return;
    }
    const amt = parseFloat(editIncAmount);
    if (isNaN(amt) || amt <= 0) {
      triggerNotification('সঠিক টাকার অঙ্ক টাইপ করুন।', 'error');
      return;
    }
    onUpdateIncome(editingIncome.id, {
      category: editIncCategory.trim(),
      amount: amt,
      date: editIncDate,
      period: editIncPeriod,
      note: editIncNote.trim()
    });
    setEditingIncome(null);
    triggerNotification('আয়ের রেকর্ড সফলভাবে সংশোধন করা হয়েছে!', 'success');
  };

  const handleConfirmDeleteIncome = () => {
    if (!deleteIncomeItem) return;
    onDeleteIncome(deleteIncomeItem.id);
    setDeleteIncomeItem(null);
    triggerNotification('আয়ের রেকর্ড সফলভাবে মুছে ফেলা হয়েছে!', 'success');
  };

  const handleSaveEditExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingExpense) return;
    if (!editExpCategory.trim()) {
      triggerNotification('অনুগ্রহ করে হিসাব ক্যাটাগরি খাত নির্বাচন করুন বা লিখুন।', 'error');
      return;
    }
    const amt = parseFloat(editExpAmount);
    if (isNaN(amt) || amt <= 0) {
      triggerNotification('সঠিক টাকার অঙ্ক টাইপ করুন।', 'error');
      return;
    }
    onUpdateExpense(editingExpense.id, {
      category: editExpCategory.trim(),
      amount: amt,
      date: editExpDate,
      period: editExpPeriod,
      note: editExpNote.trim()
    });
    setEditingExpense(null);
    triggerNotification('ব্যয়ের রেকর্ড সফলভাবে সংশোধন করা হয়েছে!', 'success');
  };

  const handleConfirmDeleteExpense = () => {
    if (!deleteExpenseItem) return;
    onDeleteExpense(deleteExpenseItem.id);
    setDeleteExpenseItem(null);
    triggerNotification('ব্যয়ের রেকর্ড সফলভাবে মুছে ফেলা হয়েছে!', 'success');
  };

  // Form states
  const [category, setCategory] = useState('');
  const [selectedBankName, setSelectedBankName] = useState(BANK_NAMES[0]);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [period, setPeriod] = useState<PeriodType>('since_12_march');
  const [note, setNote] = useState('');

  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Filter listings based on main selected period
  const filteredIncomes = incomes.filter(i => {
    if (selectedPeriod === 'all') return true;
    return i.period === selectedPeriod;
  });

  const filteredExpenses = expenses.filter(e => {
    if (selectedPeriod === 'all') return true;
    return e.period === selectedPeriod;
  });

  // Totals
  const totalIncomeSum = filteredIncomes.reduce((sum, item) => sum + item.amount, 0);
  const totalExpenseSum = filteredExpenses.reduce((sum, item) => sum + item.amount, 0);

  // Common preset categories to save typing
  const incomeCategories = [
    'সদস্য ভর্তি ফি',
    'সমিতির ফরম বিক্রয়',
    'ঋণের লভ্যাংশ/মুনাফা',
    'ব্যাংক লভ্যাংশ প্রাপ্তি',
    'বিশেষ অনুদান',
    'অন্যান্য আয়'
  ];

  const expenseCategories = [
    'খাতা, কলম ও স্টেশনারি',
    'মোবাইল বিল ও যোগাযোগ',
    'সমিতির মিটিং ও চা-নাস্তা',
    'ব্যানার ও বিজ্ঞাপন ব্যয়',
    'যাতায়াত ও ভ্রমণ বিল',
    'অনগ্রসর অনুদান',
    'ব্যাংক চার্জ বা মাশুল',
    'অন্যান্য ব্যয়'
  ];

  const triggerNotification = (message: string, type: 'success' | 'error') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 4000);
  };

  const isPostingBankProfit = activeTab === 'income' && isBankProfitIncomeCategory(category);

  const handlePostTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!category.trim()) {
      triggerNotification('অনুগ্রহ করে হিসাব ক্যাটাগরি খাত নির্বাচন করুন বা লিখুন।', 'error');
      return;
    }
    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) {
      triggerNotification('সঠিক টাকার অঙ্ক টাইপ করুন।', 'error');
      return;
    }

    if (activeTab === 'income') {
      if (isPostingBankProfit && onAddBankTransaction) {
        await onAddBankTransaction({
          bankName: selectedBankName,
          type: 'profit',
          amount: amt,
          date,
          period,
          note: note.trim() || category.trim() || 'ব্যাংক প্রদত্ত লভ্যাংশ'
        });
        triggerNotification('ব্যাংক লভ্যাংশ সরাসরি ব্যাংক জমার সাথে ও আয়ের খতিয়ানে যুক্ত হয়েছে (হাতে নগদে নয়)!', 'success');
      } else {
        onAddIncome({
          category: category.trim(),
          amount: amt,
          date,
          period,
          note: note.trim() || 'সাধারণ আয় পোস্টিং'
        });
        triggerNotification('আয়ের সফল খতিয়ান পোস্টিং দেওয়া হয়েছে!', 'success');
      }
    } else {
      onAddExpense({
        category: category.trim(),
        amount: amt,
        date,
        period,
        note: note.trim() || 'সাধারণ ব্যয় পোস্টিং'
      });
      triggerNotification('ব্যয়ের সফল খতিয়ান পোস্টিং দেওয়া হয়েছে!', 'success');
    }

    // Reset Form
    setCategory('');
    setAmount('');
    setNote('');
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

      {/* Navigation Top Tabs: Incomes vs Expenses */}
      <div className="flex bg-white rounded-xl shadow-sm border border-emerald-100 p-1 print:hidden">
        <button
          onClick={() => { setActiveTab('income'); setCategory(''); }}
          className={`flex-1 py-3 px-4 rounded-lg font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'income' 
              ? 'bg-emerald-600 text-white shadow-md' 
              : 'text-gray-600 hover:bg-slate-50'
          }`}
        >
          <TrendingUp className="h-4.5 w-4.5" />
          <span>আয় ব্যবস্থাপনা (Income Posting)</span>
        </button>
        <button
          onClick={() => { setActiveTab('expense'); setCategory(''); }}
          className={`flex-1 py-3 px-4 rounded-lg font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'expense' 
              ? 'bg-amber-500 text-white shadow-md' 
              : 'text-gray-600 hover:bg-slate-50'
          }`}
        >
          <TrendingDown className="h-4.5 w-4.5" />
          <span>ব্যয় ব্যবস্থাপনা (Expense Posting)</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Section: Postings Form */}
        {isAdmin && (
          <div className="lg:col-span-5 bg-white rounded-xl shadow border border-emerald-100 p-5 self-start print:hidden">
          <h3 className="text-md md:text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
            <PlusCircle className="h-5 w-5 text-emerald-600" />
            {activeTab === 'income' ? 'সমিতির নতুন আয় সংগৃহীত তথ্যাদি' : 'সমিতির নতুন ব্যয় সংক্রান্ত ভাউচার'}
          </h3>

          <form onSubmit={handlePostTransaction} className="space-y-4">
            
            {/* Category selection */}
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1">
                {activeTab === 'income' ? 'আয়ের প্রধান খাত *' : 'ব্যয়ের প্রধান খাত *'}
              </label>
              
              {/* Dropdown with text input for custom tags */}
              <div className="space-y-2">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-slate-50"
                >
                  <option value="">-- পূর্বে নির্ধারিত খাত নির্বাচন করুন --</option>
                  {(activeTab === 'income' ? incomeCategories : expenseCategories).map((cat, i) => (
                    <option key={i} value={cat}>{cat}</option>
                  ))}
                </select>
                
                <input
                  type="text"
                  placeholder="বা নতুন খাত টাইপ করুন..."
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                />
              </div>

              {isPostingBankProfit && (
                <div className="mt-3 space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
                  {onAddBankTransaction && (
                    <div>
                      <label className="text-[11px] font-bold text-amber-950 block mb-1">কোন ব্যাংক থেকে লভ্যাংশ পাওয়া গেছে? *</label>
                      <select
                        value={selectedBankName}
                        onChange={(e) => setSelectedBankName(e.target.value)}
                        className="w-full text-xs px-2.5 py-2 rounded-lg border border-amber-300 bg-white font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
                      >
                        {BANK_NAMES.map((name, idx) => (
                          <option key={idx} value={name}>{name}</option>
                        ))}
                      </select>
                    </div>
                  )}
                  <p className="text-[11px] text-amber-900 font-medium leading-relaxed">
                    💡 ব্যাংক লভ্যাংশ সরাসরি নির্বাচিত <strong>ব্যাংকের ব্যালেন্স</strong> ও <strong>আয়ের খতিয়ানে</strong> যুক্ত হবে; ব্যাংক থেকে উত্তোলন না করা পর্যন্ত <strong>হাতে নগদে</strong> দেখানো হবে না।
                  </p>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              {/* Amount */}
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1">টাকার পরিমাণ (টাকা) *</label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  placeholder="উদাঃ ২৫০০"
                  value={amount}
                  onChange={(e) => setAmount(cleanAndConvertDigits(e.target.value))}
                  className="w-full text-xs font-sans px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                />
              </div>

              {/* Date */}
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1">তারিখ *</label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full text-xs font-sans px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-slate-50"
                />
              </div>
            </div>

            {/* Requirement 7 Options */}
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

            {/* Notes */}
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1">সংক্ষিপ্ত নোট বিবরণী</label>
              <textarea
                placeholder="উদাঃ চা-নাস্তা বা ফরম ক্রয়ের রসিদ-৩০৫"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-slate-50"
              />
            </div>

            <button
              type="submit"
              className={`w-full py-2.5 rounded-lg font-bold text-white text-xs shadow cursor-pointer text-center flex items-center justify-center gap-2 ${
                activeTab === 'income' 
                  ? 'bg-emerald-750 hover:bg-emerald-800 border-b-2 border-emerald-950' 
                  : 'bg-amber-600 hover:bg-amber-700 border-b-2 border-amber-800'
              }`}
            >
              <PlusCircle className="h-4.5 w-4.5" />
              <span>{activeTab === 'income' ? 'আয়ের খতিয়ান রশিদ সাবমিট করুন' : 'ব্যয়ের খতিয়ান রশিদ সাবমিট করুন'}</span>
            </button>
          </form>
        </div>
        )}

        {/* Right Section: Visual ledger listings and cumulative aggregates */}
        <div className={`${isAdmin ? 'lg:col-span-7' : 'lg:col-span-12'} space-y-6 print:col-span-12 print:w-full`}>
          
          {/* Quick Filtered summary cards */}
          <div className="grid grid-cols-2 gap-4 print:hidden">
            <div className="bg-white rounded-xl shadow p-4 border-l-4 border-emerald-600 flex items-center justify-between">
              <div>
                <span className="text-[10px] text-gray-500 block uppercase font-semibold">আয় পরিমাণ (ফিল্টারকৃত)</span>
                <span className="text-lg md:text-xl font-bold font-mono text-emerald-800 block mt-1">
                  {formatBengaliCurrency(totalIncomeSum)}
                </span>
              </div>
              <TrendingUp className="h-8 w-8 text-emerald-100" />
            </div>
            
            <div className="bg-white rounded-xl shadow p-4 border-l-4 border-amber-500 flex items-center justify-between">
              <div>
                <span className="text-[10px] text-gray-500 block uppercase font-semibold">ব্যয় পরিমাণ (ফিল্টারকৃত)</span>
                <span className="text-lg md:text-xl font-bold font-mono text-amber-600 block mt-1">
                  {formatBengaliCurrency(totalExpenseSum)}
                </span>
              </div>
              <TrendingDown className="h-8 w-8 text-amber-100" />
            </div>
          </div>

          {/* Table history logs */}
          <div id="transactions-report-container" className="bg-white rounded-xl shadow p-5 border border-emerald-100 print:shadow-none print:border-none print:p-0">
            
            {renderReportHeader(
              activeTab === 'income' ? 'আয় বিবরণী খতিয়ান (আয় রেকর্ড রশিদ বুক)' : 'ব্যয় ভাউচার খতিয়ান (ব্যয় রেকর্ড রশিদ বুক)',
              `মেয়াদকাল বিভাগ: ${selectedPeriod === 'all' ? 'সকল সময়কাল' : selectedPeriod === 'since_12_march' ? '১২ মার্চ হতে' : 'পুরাতন হিসেব খাতা'}`
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 mb-6 print-hide">
              <span className="flex items-center gap-1.5 text-sm font-bold text-gray-955">
                <History className="h-4.5 w-4.5 text-emerald-600" />
                <span>{activeTab === 'income' ? 'আয় রিসিট বুক খতিয়ান' : 'ব্যয় ভাউচার খতিয়ান'}</span>
                <span className="text-[10px] bg-slate-50 border border-slate-100 rounded-full px-2.5 py-0.5 font-sans font-semibold text-slate-600">
                  {toBanglaNumber(activeTab === 'income' ? filteredIncomes.length : filteredExpenses.length)} টি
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
                  onClick={() => downloadElementAsImage("transactions-report-container", activeTab === 'income' ? 'আয়_বিবরণী_রিপোর্ট' : 'ব্যয়_ভাউচার_রিপোর্ট')}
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
                  <tr className="border-b border-slate-100 bg-slate-50 text-[10px] text-slate-500 font-semibold font-sans">
                    <th className="py-2.5 px-2">তারিখ</th>
                    <th className="py-2.5 px-2">খাত / বিবরণী</th>
                    <th className="py-2.5 px-2 text-center">সময়কাল বিভাজন</th>
                    <th className="py-2.5 px-2 text-right">টাকার পরিমান</th>
                    {isAdmin && <th className="py-2.5 px-2 text-center print-hide no-print">অ্যাকশন</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-stone-850">
                  {activeTab === 'income' ? (
                    filteredIncomes.length === 0 ? (
                      <tr>
                        <td colSpan={isAdmin ? 5 : 4} className="py-10 text-center text-stone-400 font-light text-stone-500">
                          মেয়াদের উপযুক্ত কোনো আয়ের রেকর্ড পাওয়া যায়নি!
                        </td>
                      </tr>
                    ) : (
                      filteredIncomes
                        .slice()
                        .sort((a,b) => b.date.localeCompare(a.date))
                        .map((i) => (
                          <tr key={i.id} className="hover:bg-emerald-50/10 transition-all">
                            <td className="py-2.5 px-2 font-sans text-[11px] text-slate-600">{toBanglaNumber(i.date)}</td>
                            <td className="py-2.5 px-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-bold text-gray-955">{i.category}</span>
                                {(i.id.startsWith('inc-bank-') || (i.id !== 'inc-1779776955917' && isBankProfitIncomeCategory(i.category))) && (
                                  <span className="text-[9px] bg-amber-100 text-amber-900 border border-amber-200 px-1.5 py-0.5 rounded font-bold">
                                    ব্যাংক জমায় যুক্ত (হাতে নগদ নয়)
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] text-stone-450 max-w-[200px] truncate block font-light">{i.note}</span>
                            </td>
                            <td className="py-2.5 px-2 text-center">
                              <span className="text-[9.5px] font-sans px-2.5 py-0.5 rounded-full font-bold bg-amber-50 text-amber-900">
                                {i.period === 'since_12_march' ? '১২ মার্চ হতে' : 'পুরাতন হিসাব'}
                              </span>
                            </td>
                            <td className="py-2.5 px-2 text-right font-bold text-emerald-700 font-sans">
                              {formatBengaliCurrency(i.amount)}
                            </td>
                            {isAdmin && (
                              <td className="py-2.5 px-2 text-center scale-95 space-x-1 whitespace-nowrap print-hide no-print">
                                <button
                                  type="button"
                                  onClick={() => handleStartEditIncome(i)}
                                  className="p-1 inline-flex items-center justify-center rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 transition cursor-pointer"
                                  title="সম্পাদনা"
                                >
                                  <Edit className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteIncomeItem(i)}
                                  className="p-1 inline-flex items-center justify-center rounded bg-red-50 hover:bg-red-100 text-red-650 transition cursor-pointer"
                                  title="মুছে ফেলুন"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            )}
                          </tr>
                        ))
                    )
                  ) : (
                    filteredExpenses.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-10 text-center text-stone-400 font-light text-stone-500">
                          মেয়াদের উপযুক্ত কোনো ব্যয়ের রেকর্ড পাওয়া যায়নি!
                        </td>
                      </tr>
                    ) : (
                      filteredExpenses
                        .slice()
                        .sort((a,b) => b.date.localeCompare(a.date))
                        .map((e) => (
                          <tr key={e.id} className="hover:bg-amber-50/10 transition-all">
                            <td className="py-2.5 px-2 font-sans text-[11px] text-slate-650">{toBanglaNumber(e.date)}</td>
                            <td className="py-2.5 px-2">
                              <span className="font-bold text-gray-955 block">{e.category}</span>
                              <span className="text-[10px] text-stone-450 max-w-[150px] truncate block font-light">{e.note}</span>
                            </td>
                            <td className="py-2.5 px-2 text-center">
                              <span className="text-[9.5px] font-sans px-2.5 py-0.5 rounded-full font-bold bg-stone-100 text-stone-700 font-medium">
                                {e.period === 'since_12_march' ? '১২ মার্চ হতে' : 'পুরাতন হিসাব'}
                              </span>
                            </td>
                            <td className="py-2.5 px-2 text-right font-bold text-red-600 font-sans">
                              {formatBengaliCurrency(e.amount)}
                            </td>
                            {isAdmin && (
                              <td className="py-2.5 px-2 text-center scale-95 space-x-1 whitespace-nowrap print-hide no-print">
                                <button
                                  type="button"
                                  onClick={() => handleStartEditExpense(e)}
                                  className="p-1 inline-flex items-center justify-center rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-805 transition cursor-pointer"
                                  title="সম্পাদনা"
                                >
                                  <Edit className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteExpenseItem(e)}
                                  className="p-1 inline-flex items-center justify-center rounded bg-red-50 hover:bg-red-100 text-red-650 transition cursor-pointer"
                                  title="মুছে ফেলুন"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            )}
                          </tr>
                        ))
                    )
                  )}
                </tbody>
                <tfoot>
                  <tr className="border-t border-stone-300 font-bold bg-slate-100 text-xs text-slate-800">
                    <td colSpan={3} className="py-2.5 px-2 text-right font-bold">
                      {activeTab === 'income' ? 'সর্বমোট আয় আদায় (চলতি মেয়াদে):' : 'সর্বমোট পরিচালন ব্যয় (চলতি মেয়াদে):'}
                    </td>
                    <td className={`py-2.5 px-2 text-right font-mono text-sm font-bold ${activeTab === 'income' ? 'text-emerald-850' : 'text-red-600'}`}>
                      {formatBengaliCurrency(activeTab === 'income' ? totalIncomeSum : totalExpenseSum)}
                    </td>
                    {isAdmin && <td className="py-2.5 px-2 print-hide no-print"></td>}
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

      {/* Income Transaction EDIT modal */}
      <AnimatePresence>
        {editingIncome && (
          <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <div className="fixed inset-0 cursor-pointer" onClick={() => setEditingIncome(null)} />
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 15 }}
              className="relative bg-white rounded-2xl border border-stone-150 shadow-2xl max-w-md w-full overflow-hidden p-6 z-10 font-sans text-stone-800"
            >
              <div className="pb-3 border-b border-stone-150 flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Edit className="h-5 w-5 text-emerald-750" />
                  <h3 className="text-sm font-extrabold text-stone-900">আয় খতিয়ান সংশোধন ✏️</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingIncome(null)}
                  className="p-1 rounded-lg hover:bg-stone-100 text-stone-400 hover:text-stone-700 transition cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleSaveEditIncome} className="space-y-4 text-xs font-semibold">
                <div>
                  <label className="text-stone-600 block mb-1">আয়ের খাত *</label>
                  <select
                    value={editIncCategory}
                    onChange={(e) => setEditIncCategory(e.target.value)}
                    className="w-full text-xs p-2.5 rounded-lg border border-stone-300 bg-white outline-none"
                  >
                    <option value="">-- পূর্বে নির্ধারিত খাত নির্বাচন করুন --</option>
                    {incomeCategories.map((cat, idx) => (
                      <option key={idx} value={cat}>{cat}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    placeholder="বা নতুন খাত টাইপ করুন..."
                    value={editIncCategory}
                    onChange={(e) => setEditIncCategory(e.target.value)}
                    className="w-full text-xs p-2.5 rounded-lg border border-stone-300 bg-white mt-2 font-semibold outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-stone-600 block mb-1">টাকার পরিমাণ *</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      value={editIncAmount}
                      onChange={(e) => setEditIncAmount(cleanAndConvertDigits(e.target.value))}
                      className="w-full text-xs p-2.5 rounded-lg border border-stone-300 font-mono font-bold outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-stone-600 block mb-1">তারিখ *</label>
                    <input
                      type="date"
                      required
                      value={editIncDate}
                      onChange={(e) => setEditIncDate(e.target.value)}
                      className="w-full text-xs p-2.5 rounded-lg border border-stone-300 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-stone-600 block mb-1">হিসাব বিভাজন ক্যাটাগরি *</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setEditIncPeriod('since_12_march')}
                      className={`py-2 px-2.5 rounded-lg text-xs font-semibold border flex flex-col items-center justify-center cursor-pointer ${
                        editIncPeriod === 'since_12_march'
                          ? 'bg-amber-100 border-amber-400 text-amber-955'
                          : 'bg-stone-50 text-stone-600 border-stone-200'
                      }`}
                    >
                      <span className="text-[10px] leading-tight font-bold">১২ মার্চ থেকে</span>
                      <span className="text-[8px] opacity-80 leading-tight">নতুন হিসাব</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditIncPeriod('prior')}
                      className={`py-2 px-2.5 rounded-lg text-xs font-semibold border flex flex-col items-center justify-center cursor-pointer ${
                        editIncPeriod === 'prior'
                          ? 'bg-amber-100 border-amber-400 text-amber-955 font-bold'
                          : 'bg-stone-50 text-stone-600 border-stone-200'
                      }`}
                    >
                      <span className="text-[10px] leading-tight font-bold">পুরাতন হিসাব</span>
                      <span className="text-[8px] opacity-80 leading-tight">পূর্বের হিসাব</span>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-stone-600 block mb-1">সংক্ষিপ্ত নোট</label>
                  <textarea
                    value={editIncNote}
                    onChange={(e) => setEditIncNote(e.target.value)}
                    rows={2}
                    className="w-full text-xs p-2.5 rounded-lg border border-stone-300 outline-none bg-white font-normal"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-stone-100">
                  <button
                    type="button"
                    onClick={() => setEditingIncome(null)}
                    className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl transition cursor-pointer"
                  >
                    বাতিল
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl transition cursor-pointer shadow-md"
                  >
                    হালনাগাদ
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Income Transaction DELETE confirmation dialog modal */}
      <AnimatePresence>
        {deleteIncomeItem && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-red-155 space-y-4 font-sans text-stone-800"
            >
              <div className="flex items-center gap-3 text-red-750 pb-2 border-b border-stone-100">
                <Trash2 className="h-5 w-5" />
                <h3 className="text-sm font-extrabold text-stone-900">আয় ডিলিট নিশ্চিতকরণ 🚨</h3>
              </div>

              <p className="text-xs text-stone-600 leading-relaxed font-semibold">
                আপনি কি নিশ্চিতভাবে এই আয়ের বিবরণীটি মুছে ফেলতে চান? <br />
                খাতঃ <span className="font-bold text-stone-955">"{deleteIncomeItem.category}"</span> <br />
                টাকাঃ <span className="font-bold text-red-650">{formatBengaliCurrency(deleteIncomeItem.amount)}</span>
              </p>

              <div className="flex items-center gap-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setDeleteIncomeItem(null)}
                  className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-705 rounded-xl text-[11px] transition cursor-pointer font-bold"
                >
                  বাতিল
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteIncome}
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-[11px] transition cursor-pointer shadow-md font-bold"
                >
                  মুছে ফেলুন
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Expense Transaction EDIT modal */}
      <AnimatePresence>
        {editingExpense && (
          <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <div className="fixed inset-0 cursor-pointer" onClick={() => setEditingExpense(null)} />
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 15 }}
              className="relative bg-white rounded-2xl border border-stone-150 shadow-2xl max-w-md w-full overflow-hidden p-6 z-10 font-sans text-stone-800"
            >
              <div className="pb-3 border-b border-stone-150 flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Edit className="h-5 w-5 text-amber-650" />
                  <h3 className="text-sm font-extrabold text-stone-900">ব্যয় ভাউচার সংশোধন ✏️</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingExpense(null)}
                  className="p-1 rounded-lg hover:bg-stone-100 text-stone-400 hover:text-stone-700 transition cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleSaveEditExpense} className="space-y-4 text-xs font-semibold">
                <div>
                  <label className="text-stone-600 block mb-1">ব্যয়ের খাত *</label>
                  <select
                    value={editExpCategory}
                    onChange={(e) => setEditExpCategory(e.target.value)}
                    className="w-full text-xs p-2.5 rounded-lg border border-stone-300 bg-white outline-none"
                  >
                    <option value="">-- পূর্বে নির্ধারিত খাত নির্বাচন করুন --</option>
                    {expenseCategories.map((cat, idx) => (
                      <option key={idx} value={cat}>{cat}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    placeholder="বা নতুন খাত টাইপ করুন..."
                    value={editExpCategory}
                    onChange={(e) => setEditExpCategory(e.target.value)}
                    className="w-full text-xs p-2.5 rounded-lg border border-stone-300 bg-white mt-2 font-semibold outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-stone-600 block mb-1">টাকার পরিমাণ *</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      value={editExpAmount}
                      onChange={(e) => setEditExpAmount(cleanAndConvertDigits(e.target.value))}
                      className="w-full text-xs p-2.5 rounded-lg border border-stone-300 font-mono font-bold outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-stone-600 block mb-1">তারিখ *</label>
                    <input
                      type="date"
                      required
                      value={editExpDate}
                      onChange={(e) => setEditExpDate(e.target.value)}
                      className="w-full text-xs p-2.5 rounded-lg border border-stone-300 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-stone-600 block mb-1">হিসাব বিভাজন ক্যাটাগরি *</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setEditExpPeriod('since_12_march')}
                      className={`py-2 px-2.5 rounded-lg text-xs font-semibold border flex flex-col items-center justify-center cursor-pointer ${
                        editExpPeriod === 'since_12_march'
                          ? 'bg-amber-100 border-amber-400 text-amber-955'
                          : 'bg-stone-50 text-stone-600 border-stone-200'
                      }`}
                    >
                      <span className="text-[10px] leading-tight font-bold">১২ মার্চ থেকে</span>
                      <span className="text-[8px] opacity-80 leading-tight">নতুন হিসাব</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditExpPeriod('prior')}
                      className={`py-2 px-2.5 rounded-lg text-xs font-semibold border flex flex-col items-center justify-center cursor-pointer ${
                        editExpPeriod === 'prior'
                          ? 'bg-amber-100 border-amber-400 text-amber-955 font-bold'
                          : 'bg-stone-50 text-stone-600 border-stone-200'
                      }`}
                    >
                      <span className="text-[10px] leading-tight font-bold">পুরাতন হিসাব</span>
                      <span className="text-[8px] opacity-80 leading-tight">পূর্বের হিসাব</span>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-stone-600 block mb-1">সংক্ষিপ্ত নোট</label>
                  <textarea
                    value={editExpNote}
                    onChange={(e) => setEditExpNote(e.target.value)}
                    rows={2}
                    className="w-full text-xs p-2.5 rounded-lg border border-stone-300 outline-none bg-white font-normal"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-stone-100">
                  <button
                    type="button"
                    onClick={() => setEditingExpense(null)}
                    className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl transition cursor-pointer"
                  >
                    বাতিল
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl transition cursor-pointer shadow-md"
                  >
                    হালনাগাদ
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Expense Transaction DELETE confirmation dialog modal */}
      <AnimatePresence>
        {deleteExpenseItem && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-red-155 space-y-4 font-sans text-stone-800"
            >
              <div className="flex items-center gap-3 text-red-750 pb-2 border-b border-stone-100">
                <Trash2 className="h-5 w-5" />
                <h3 className="text-sm font-extrabold text-stone-900">ব্যয় ডিলিট নিশ্চিতকরণ 🚨</h3>
              </div>

              <p className="text-xs text-stone-600 leading-relaxed font-semibold">
                আপনি কি নিশ্চিতভাবে এই ব্যয়ের ভাউচার রেকর্ড বিবরণীটি মুছে ফেলতে চান? <br />
                খাতঃ <span className="font-bold text-stone-955">"{deleteExpenseItem.category}"</span> <br />
                টাকাঃ <span className="font-bold text-red-650">{formatBengaliCurrency(deleteExpenseItem.amount)}</span>
              </p>

              <div className="flex items-center gap-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setDeleteExpenseItem(null)}
                  className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-705 rounded-xl text-[11px] transition cursor-pointer font-bold"
                >
                  বাতিল
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteExpense}
                  className="px-4 py-2 bg-red-650 hover:bg-red-700 text-white rounded-xl text-[11px] transition cursor-pointer shadow-md font-bold"
                >
                  মুছে ফেলুন
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
