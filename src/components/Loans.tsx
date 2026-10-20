import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Building2, 
  CheckCircle2,
  HelpCircle, 
  User, 
  Users, 
  PlusCircle, 
  ArrowUpRight, 
  ArrowDownRight, 
  TrendingUp, 
  UserMinus,
  Coins,
  X,
  Edit,
  Trash2,
  Printer,
  Image
} from 'lucide-react';
import { Member, LoanTransaction, PeriodType } from '../types';
import { formatBengaliCurrency, toBanglaNumber, getDigitalIdForMember, downloadElementAsImage } from '../utils';

interface LoansProps {
  members: Member[];
  loans: LoanTransaction[];
  onAddLoan: (loan: Omit<LoanTransaction, 'id'>) => void;
  onUpdateLoan: (id: string, updatedData: any) => void;
  onDeleteLoan: (id: string) => void;
  selectedPeriod: 'all' | PeriodType;
  userRole?: 'admin' | 'member' | null;
}

const cleanAndConvertDigits = (val: string) => {
  const banglaDigits = {'০':'0','১':'1','২':'2','৩':'3','৪':'4','৫':'5','৬':'6','৭':'7','৮':'8','৯':'9'};
  let cleaned = val.replace(/[০-৯]/g, (match) => banglaDigits[match as keyof typeof banglaDigits] || match);
  cleaned = cleaned.replace(/[^0-9.]/g, '');
  return cleaned;
};

export default function Loans({
  members,
  loans,
  onAddLoan,
  onUpdateLoan,
  onDeleteLoan,
  selectedPeriod,
  userRole
}: LoansProps) {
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

  // Local UI State
  const [borrowerType, setBorrowerType] = useState<'member' | 'outsider'>('member');
  const [selectedMemberId, setSelectedMemberId] = useState(members[0]?.id || '');
  const [outsiderName, setOutsiderName] = useState('');
  
  // Transaction Posting forms
  const [loanType, setLoanType] = useState<'give' | 'receive'>('give');
  const [loanAmount, setLoanAmount] = useState('');
  const [loanDate, setLoanDate] = useState(new Date().toISOString().split('T')[0]);
  const [loanPeriod, setLoanPeriod] = useState<PeriodType>('since_12_march');
  const [loanNote, setLoanNote] = useState('');

  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [isPostingModalOpen, setIsPostingModalOpen] = useState(false);

  // Mobile Back Button / Navigation handling to exit posting modal
  React.useEffect(() => {
    if (isPostingModalOpen) {
      window.location.hash = 'loans-posting';
      const handleHashChange = () => {
        if (window.location.hash !== '#loans-posting') {
          setIsPostingModalOpen(false);
        }
      };
      window.addEventListener('hashchange', handleHashChange);
      return () => {
        window.removeEventListener('hashchange', handleHashChange);
      };
    } else {
      if (window.location.hash === '#loans-posting') {
        window.location.hash = '';
      }
    }
  }, [isPostingModalOpen]);


  // Loan edit & delete states
  const [editingLoan, setEditingLoan] = useState<LoanTransaction | null>(null);
  const [deleteLoanItem, setDeleteLoanItem] = useState<LoanTransaction | null>(null);
  const [editLoanType, setEditLoanType] = useState<'give' | 'receive'>('give');
  const [editBorrowerType, setEditBorrowerType] = useState<'member' | 'outsider'>('member');
  const [editSelectedMemberId, setEditSelectedMemberId] = useState('');
  const [editOutsiderName, setEditOutsiderName] = useState('');
  const [editLoanAmount, setEditLoanAmount] = useState('');
  const [editLoanDate, setEditLoanDate] = useState('');
  const [editLoanPeriod, setEditLoanPeriod] = useState<PeriodType>('since_12_march');
  const [editLoanNote, setEditLoanNote] = useState('');

  const handleStartEditLoan = (l: LoanTransaction) => {
    setEditingLoan(l);
    setEditLoanType(l.type);
    setEditBorrowerType(l.memberId ? 'member' : 'outsider');
    setEditSelectedMemberId(l.memberId || (members[0]?.id || ''));
    setEditOutsiderName(l.borrowerName);
    setEditLoanAmount(l.amount.toString());
    setEditLoanDate(l.date);
    setEditLoanPeriod(l.period);
    setEditLoanNote(l.note);
  };

  const handleSaveEditLoan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLoan) return;

    let borrowerName = '';
    let memberId: string | undefined = undefined;

    if (editBorrowerType === 'member') {
      const match = members.find(m => m.id === editSelectedMemberId);
      if (!match) {
        triggerNotification('অনুগ্রহ করে সঠিক সদস্য নির্বাচন করুন।', 'error');
        return;
      }
      borrowerName = match.name;
      memberId = match.id;
    } else {
      if (!editOutsiderName.trim()) {
        triggerNotification('অনুগ্রহ করে বাইরের ঋণগ্রহীতার নাম টাইপ করুন।', 'error');
        return;
      }
      borrowerName = editOutsiderName.trim();
    }

    const amount = parseFloat(editLoanAmount);
    if (isNaN(amount) || amount <= 0) {
      triggerNotification('সঠিক টাকার অঙ্ক প্রদান করুন।', 'error');
      return;
    }

    onUpdateLoan(editingLoan.id, {
      borrowerName,
      memberId,
      type: editLoanType,
      amount,
      date: editLoanDate,
      period: editLoanPeriod,
      note: editLoanNote.trim() || (editLoanType === 'give' ? 'সমিতি হতে ঋণ প্রদান' : 'ঋণের কিস্তি বা আংশিক আদায়')
    });

    setEditingLoan(null);
    triggerNotification('ধারের ট্রানজেকশন সফলভাবে সংশোধন করা হয়েছে!', 'success');
  };

  const handleConfirmDeleteLoan = () => {
    if (!deleteLoanItem) return;
    onDeleteLoan(deleteLoanItem.id);
    setDeleteLoanItem(null);
    triggerNotification('ধারের লেনদেনের তথ্যটি সফলভাবে মুছে ফেলা হয়েছে!', 'success');
  };

  // Filter loans according to global selected period
  const filteredLoans = loans.filter(l => {
    if (selectedPeriod === 'all') return true;
    return l.period === selectedPeriod;
  });

  // Calculate global summary for loans based on target period
  const totalGiven = filteredLoans
    .filter(l => l.type === 'give')
    .reduce((sum, item) => sum + item.amount, 0);

  const totalRecovered = filteredLoans
    .filter(l => l.type === 'receive')
    .reduce((sum, item) => sum + item.amount, 0);

  const netOutstanding = totalGiven - totalRecovered;

  // Aggregate loans by unique Borrower Name to show individual ledger status
  const borrowerAggregates: Record<string, {
    name: string;
    isMember: boolean;
    totalGiven: number;
    totalReceived: number;
    balance: number;
    lastActive: string;
  }> = {};

  // We should aggregate loans from ALL periods to show the real current status of each borrower
  loans.forEach(tx => {
    const key = tx.borrowerName;
    if (!borrowerAggregates[key]) {
      borrowerAggregates[key] = {
        name: tx.borrowerName,
        isMember: !!tx.memberId,
        totalGiven: 0,
        totalReceived: 0,
        balance: 0,
        lastActive: tx.date
      };
    }
    
    if (tx.type === 'give') {
      borrowerAggregates[key].totalGiven += tx.amount;
    } else {
      borrowerAggregates[key].totalReceived += tx.amount;
    }
    
    borrowerAggregates[key].balance = borrowerAggregates[key].totalGiven - borrowerAggregates[key].totalReceived;
    if (tx.date > borrowerAggregates[key].lastActive) {
      borrowerAggregates[key].lastActive = tx.date;
    }
  });

  // Handle Posting Loan Transaction
  const handlePostLoan = (e: React.FormEvent) => {
    e.preventDefault();
    
    let borrowerName = '';
    let memberId: string | undefined = undefined;

    if (borrowerType === 'member') {
      const match = members.find(m => m.id === selectedMemberId);
      if (!match) {
        triggerNotification('অনুগ্রহ করে সঠিক সদস্য নির্বাচন করুন।', 'error');
        return;
      }
      borrowerName = match.name;
      memberId = match.id;
    } else {
      if (!outsiderName.trim()) {
        triggerNotification('অনুগ্রহ করে বাইরের ঋণগ্রহীতার নাম টাইপ করুন।', 'error');
        return;
      }
      borrowerName = outsiderName.trim();
    }

    const amount = parseFloat(loanAmount);
    if (isNaN(amount) || amount <= 0) {
      triggerNotification('সঠিক টাকার অঙ্ক প্রদান করুন।', 'error');
      return;
    }

    // Safety checks: Cannot recover more than outstanding balance of a borrower
    if (loanType === 'receive') {
      const currentOutstanding = borrowerAggregates[borrowerName]?.balance || 0;
      if (amount > currentOutstanding) {
        triggerNotification(
          `জমা ভুল হয়েছে! ${borrowerName}-এর সর্বোচ্চ বকেয়া ঋণ ${formatBengaliCurrency(currentOutstanding)}।`,
          'error'
        );
        return;
      }
    }

    onAddLoan({
      borrowerName,
      memberId,
      type: loanType,
      amount,
      date: loanDate,
      period: loanPeriod,
      note: loanNote.trim() || (loanType === 'give' ? 'সমিতি হতে ঋণ প্রদান' : 'ঋণের কিস্তি বা আংশিক আদায়')
    });

    // Reset Form fields
    setLoanAmount('');
    setLoanNote('');
    if (borrowerType === 'outsider') {
      setOutsiderName('');
    }
    setIsPostingModalOpen(false);
    triggerNotification('ধার লেনদেনের তথ্যটি সফলভাবে পোস্টিং করা হয়েছে!', 'success');
  };

  const triggerNotification = (message: string, type: 'success' | 'error') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 3000);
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

      {/* Top Loan KPI summaries */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 print:hidden">
        <div className="bg-white rounded-xl shadow p-5 border-l-4 border-amber-500">
          <span className="text-xs text-gray-500 block">চলতি মোট প্রদানকৃত ঋণ</span>
          <span className="text-2xl font-bold text-slate-900 block mt-2 font-mono">{formatBengaliCurrency(totalGiven)}</span>
          <span className="text-[10px] text-gray-500 mt-1 block">নির্বাচিত সময়কালে সমিতি থেকে বন্টনকৃত লোন।</span>
        </div>
        <div className="bg-white rounded-xl shadow p-5 border-l-4 border-emerald-500">
          <span className="text-xs text-gray-500 block">চলতি মোট আদায়কৃত ঋণ</span>
          <span className="text-2xl font-bold text-emerald-700 block mt-2 font-mono">{formatBengaliCurrency(totalRecovered)}</span>
          <span className="text-[10px] text-gray-500 mt-1 block">নির্বাচিত সময়কালে ঋণ ফেরত আদায়।</span>
        </div>
        <div className="bg-gradient-to-r from-amber-50 to-orange-50 rounded-xl shadow p-5 border-l-4 border-blue-600">
          <span className="text-xs text-blue-900 font-bold block">বকেয়া ঋণের নিট স্থিতি (আউটস্ট্যান্ডিং)</span>
          <span className="text-2xl font-extrabold text-blue-950 block mt-2 font-mono">{formatBengaliCurrency(netOutstanding)}</span>
          <span className="text-[10px] text-blue-800 mt-1 block">নিট বকেয়া যাহা সদস্যদের কাছে ফেরতযোগ্য।</span>
        </div>
      </div>

      {/* Quick Action Posting Form Trigger - Matching members section layout */}
      {isAdmin && (
        <div className="bg-gradient-to-r from-emerald-800 to-emerald-950 text-white rounded-xl shadow-md border border-emerald-955 p-4 flex flex-col sm:flex-row items-center justify-between gap-4 print:hidden">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 bg-emerald-700/50 rounded-lg flex items-center justify-center text-amber-300 shrink-0">
              <Coins className="h-6 w-6" />
            </div>
            <div>
              <h4 className="text-sm font-extrabold text-amber-300">ঋণ প্রদান ও কিস্তি আদায় পোস্টিং</h4>
            </div>
          </div>
          
          <button
            type="button"
            onClick={() => setIsPostingModalOpen(true)}
            className="w-full sm:w-auto py-2.5 px-5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-900 font-extrabold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-sm active:scale-95 shrink-0 print:hidden"
          >
            <PlusCircle className="h-4 w-4" />
            <span>পোস্টিং এন্ট্রি করুন ➡️</span>
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

        {/* Left Section: Active Borrowers aggregate cards with loan states */}
        <div className="lg:col-span-12 xl:col-span-5 bg-white rounded-xl shadow p-5 border border-emerald-100 h-max print:hidden">
          <h3 className="text-sm font-bold text-gray-900 mb-4 flex items-center gap-1.5">
            <Users className="h-4.5 w-4.5 text-emerald-600" />
            ঋণগ্রহীতাদের বকেয়া ঋণ স্থিতি (ব্যক্তিগত খাতা)
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-4">
            {Object.keys(borrowerAggregates).length === 0 ? (
              <div className="col-span-full text-center py-6 text-stone-400 text-xs leading-relaxed">
                সমিতিতে কোনো সক্রিয় ঋণগ্রহীতার রেকর্ড নেই।
              </div>
            ) : (
              Object.values(borrowerAggregates).map((borrower, i) => (
                <div key={i} className="p-4 rounded-xl border border-slate-100 bg-slate-50/50 flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-slate-800">{borrower.name}</span>
                      <span className={`text-[8.5px] px-1.5 py-0.5 rounded-full font-bold ${
                        borrower.isMember 
                          ? 'bg-blue-105 text-blue-700 border border-blue-200' 
                          : 'bg-purple-105 text-purple-700 border border-purple-200'
                      }`}>
                        {borrower.isMember ? 'সদস্য' : 'বাইরের লোক'}
                      </span>
                    </div>
                    <span className="text-[10px] text-gray-500 font-sans block mt-1">
                      প্রদত্ত: {toBanglaNumber(borrower.totalGiven.toLocaleString())} | ফেরত: {toBanglaNumber(borrower.totalReceived.toLocaleString())}
                    </span>
                  </div>

                  <div className="text-right">
                    <span className={`text-xs font-extrabold font-sans block ${
                      borrower.balance > 0 ? 'text-red-650' : 'text-emerald-700'
                    }`}>
                      {formatBengaliCurrency(borrower.balance)}
                    </span>
                    <span className="text-[9px] text-stone-400 block mt-0.5">বকেয়া ঋণ স্থিতি</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right Section: All Loan history logs - subject to Global Filter */}
        <div id="loans-report-container" className="lg:col-span-12 xl:col-span-7 bg-white rounded-xl shadow p-5 border border-emerald-100 self-start animate-fade-in print:col-span-12 print:w-full print:border-none print:shadow-none print:p-0">
          
          {renderReportHeader(
            "ধার ও আদায়ের বিবরণী খতিয়ান (ঋণ রেকর্ড বুক)",
            `মেয়াদকাল বিভাগ: ${selectedPeriod === 'all' ? 'সকল সময়কাল' : selectedPeriod === 'since_12_march' ? '১২ মার্চ হতে' : 'পুরাতন হিসেব খাতা'}`
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 mb-6 print-hide">
            <span className="flex items-center gap-1.5 text-sm font-bold text-gray-955">
              <span>ঋণ ও আদায়ের হালনাগাদ রেকর্ড বুক</span>
              <span className="text-[10px] bg-slate-50 border border-slate-100 py-0.5 px-2 text-slate-650 rounded-full font-sans font-semibold">
                {toBanglaNumber(filteredLoans.length)} টি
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
                onClick={() => downloadElementAsImage("loans-report-container", "ঋণ_ও_আদায়_খতিয়ান_রিপোর্ট")}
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
                <tr className="border-b border-stone-100 bg-slate-50 text-[10px] text-slate-500 font-semibold font-sans">
                  <th className="py-2.5 px-2">তারিখ</th>
                  <th className="py-2.5 px-2">ঋণগ্রহীতা</th>
                  <th className="py-2.5 px-2">লেনদেনের ধরন</th>
                  <th className="py-2.5 px-2">সময়কাল বিভাগ</th>
                  <th className="py-2.5 px-2 text-right">আমানত/আদায় (+)</th>
                  <th className="py-2.5 px-2 text-right">ঋণপ্র প্রদান (-)</th>
                  {isAdmin && <th className="py-2.5 px-2 text-right font-sans print:hidden">অ্যাকশন</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs text-stone-850">
                {filteredLoans.length === 0 ? (
                  <tr>
                    <td colSpan={isAdmin ? 7 : 6} className="py-8 text-center text-stone-450">
                      এই মেয়াদে কোনো লোন লেনদেন পাওয়া যায়নি!
                    </td>
                  </tr>
                ) : (
                  filteredLoans
                    .slice()
                    .sort((a,b) => b.date.localeCompare(a.date))
                    .map((l) => (
                      <tr key={l.id} className="hover:bg-amber-50/15 transition-all">
                        <td className="py-2.5 px-2 font-sans text-[11px] text-slate-655">{toBanglaNumber(l.date)}</td>
                        <td className="py-2.5 px-2">
                          <span className="font-bold block text-slate-800">{l.borrowerName}</span>
                          <span className="text-[9px] text-stone-400 font-light max-w-[120px] truncate block">{l.note}</span>
                        </td>
                        <td className="py-2.5 px-2">
                          <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                            l.type === 'give' 
                              ? 'bg-amber-150/80 text-amber-955' 
                              : 'bg-emerald-100 text-emerald-955'
                          }`}>
                            {l.type === 'give' ? 'ঋণ প্রদান (-)' : 'কিস্তি আদায় (+)'}
                          </span>
                        </td>
                        <td className="py-2.5 px-2">
                          <span className="text-[9px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full font-bold block w-max">
                            {l.period === 'since_12_march' ? '১২ মার্চ হতে' : 'পুরাতন জের'}
                          </span>
                        </td>
                        <td className="py-2.5 px-2 text-right font-bold text-emerald-700 font-sans">
                          {l.type === 'receive' ? formatBengaliCurrency(l.amount) : '—'}
                        </td>
                        <td className="py-2.5 px-2 text-right font-bold text-amber-600 font-sans">
                          {l.type === 'give' ? formatBengaliCurrency(l.amount) : '—'}
                        </td>
                        {isAdmin && (
                          <td className="py-2.5 px-2 text-right scale-95 origin-right space-x-1 whitespace-nowrap print:hidden">
                            <button
                              type="button"
                              onClick={() => handleStartEditLoan(l)}
                              className="p-1 inline-flex items-center justify-center rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-805 transition cursor-pointer"
                              title="সম্পাদনা"
                            >
                              <Edit className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteLoanItem(l)}
                              className="p-1 inline-flex items-center justify-center rounded bg-red-50 hover:bg-red-100 text-red-650 transition cursor-pointer"
                              title="মুছে ফেলুন"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))
                )}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-stone-300 font-extrabold bg-slate-150 text-xs text-slate-800">
                  <td colSpan={4} className="py-2.5 px-2 text-right font-bold">
                    সর্বমোট ঋণ হিসাব (চলতি মেয়াদে):
                  </td>
                  <td className="py-2.5 px-2 text-right text-emerald-800 font-bold font-mono">
                    {formatBengaliCurrency(totalRecovered)}
                  </td>
                  <td className="py-2.5 px-2 text-right text-amber-600 font-bold font-mono">
                    {formatBengaliCurrency(totalGiven)}
                  </td>
                  {isAdmin && <td className="py-2.5 px-2 print:hidden"></td>}
                </tr>
                <tr className="border-t border-stone-200 font-extrabold bg-amber-500/5 text-xs text-amber-950 border-b-2 border-stone-300">
                  <td colSpan={4} className="py-2.5 px-2 text-right font-extrabold text-[12px]">
                    নিট চলিত বকেয়া ঋণের পরিমাণ:
                  </td>
                  <td colSpan={2} className="py-2.5 px-2 text-right font-extrabold text-[13px] text-amber-900 font-mono">
                    {formatBengaliCurrency(netOutstanding)}
                  </td>
                  {isAdmin && <td className="py-2.5 px-2 print:hidden"></td>}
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

      {/* Interactive Posting Dialog Form Modal */}
      <AnimatePresence>
        {isPostingModalOpen && (
          <div className="fixed inset-0 z-50 overflow-y-auto">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsPostingModalOpen(false)}
              className="fixed inset-0 bg-stone-950/60 backdrop-blur-xs"
            />

            {/* Modal Body Wrapper */}
            <div className="flex min-h-full items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 15 }}
                className="relative bg-white rounded-2xl border border-stone-150 shadow-2xl max-w-lg w-full overflow-hidden p-6 z-10"
              >
                {/* Header title & Close Button */}
                <div className="pb-3 border-b border-stone-150 flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Coins className="h-5 w-5 text-emerald-600" />
                    <div>
                      <h3 className="text-sm md:text-md font-extrabold text-stone-900">
                        ঋণ প্রদান ও কিস্তি আদায় পোস্টিং
                      </h3>
                    </div>
                  </div>
                  <button
                    onClick={() => setIsPostingModalOpen(false)}
                    className="p-1 rounded-lg hover:bg-stone-100 text-stone-400 hover:text-stone-700 transition cursor-pointer"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <form onSubmit={handlePostLoan} className="space-y-4">
                  {/* Action type */}
                  <div>
                    <label className="text-xs font-semibold text-stone-700 block mb-1">লেনদেনের ধরন *</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setLoanType('give')}
                        className={`py-2 px-3 rounded-lg text-xs font-bold transition-all border cursor-pointer ${
                          loanType === 'give' 
                            ? 'bg-amber-500 border-amber-600 text-white shadow-sm font-extrabold' 
                            : 'bg-amber-50 text-amber-900 border-amber-100 hover:bg-amber-100'
                        }`}
                      >
                        ঋণ প্রদান (-)
                      </button>
                      <button
                        type="button"
                        onClick={() => setLoanType('receive')}
                        className={`py-2 px-3 rounded-lg text-xs font-bold transition-all border cursor-pointer ${
                          loanType === 'receive' 
                            ? 'bg-emerald-600 border-emerald-700 text-white shadow-sm font-extrabold' 
                            : 'bg-emerald-50 text-emerald-850 border-emerald-100'
                        }`}
                      >
                        ঋণ ফেরত আদায় (+)
                      </button>
                    </div>
                  </div>

                  {/* Borrower Details */}
                  <div>
                    <label className="text-xs font-semibold text-stone-700 block mb-1">ঋণ গ্রহণকারী ব্যক্তির বিবরণ *</label>
                    <div className="grid grid-cols-2 gap-2 mb-3">
                      <button
                        type="button"
                        onClick={() => setBorrowerType('member')}
                        className={`py-1.5 px-3 rounded-md text-xs font-semibold transition-all border cursor-pointer ${
                          borrowerType === 'member' 
                            ? 'bg-emerald-100 border-emerald-400 text-emerald-950 font-bold' 
                            : 'bg-stone-50 text-stone-600 border-stone-200'
                        }`}
                      >
                        সমিতির সদস্য
                      </button>
                      <button
                        type="button"
                        onClick={() => setBorrowerType('outsider')}
                        className={`py-1.5 px-3 rounded-md text-xs font-semibold transition-all border cursor-pointer ${
                          borrowerType === 'outsider' 
                            ? 'bg-emerald-100 border-emerald-400 text-emerald-955 font-bold' 
                            : 'bg-stone-50 text-stone-600 border-stone-200'
                        }`}
                      >
                        বাইরের ব্যক্তি (অসদস্য)
                      </button>
                    </div>

                    {borrowerType === 'member' ? (
                      <div>
                        <label className="text-[10px] text-stone-500 block mb-1">সদস্য বাছাই করুন</label>
                        <select
                          value={selectedMemberId}
                          onChange={(e) => setSelectedMemberId(e.target.value)}
                          className="w-full text-xs px-3 py-2 rounded-lg border border-stone-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-stone-50 font-sans italic font-bold text-stone-800"
                        >
                          {members.map(m => (
                            <option key={m.id} value={m.id}>
                              {m.name} (আইডি: {toBanglaNumber(m.id)})
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <div>
                        <label className="text-[10px] text-stone-500 block mb-1">ঋণগ্রহীতার পূর্ণ নাম লিখুন</label>
                        <input
                          type="text"
                          required
                          placeholder="উদাঃ আব্দুর রহীম (ছৈলা গ্রাম)"
                          value={outsiderName}
                          onChange={(e) => setOutsiderName(e.target.value)}
                          className="w-full text-xs px-3 py-2 rounded-lg border border-stone-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-stone-50"
                        />
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    {/* Amount */}
                    <div>
                      <label className="text-xs font-semibold text-stone-700 block mb-1">টাকার পরিমাণ *</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        placeholder="উদাঃ ৮০০০"
                        value={loanAmount}
                        onChange={(e) => setLoanAmount(cleanAndConvertDigits(e.target.value))}
                        className="w-full text-xs font-sans px-3 py-2 rounded-lg border border-stone-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                      />
                    </div>

                    {/* Date */}
                    <div>
                      <label className="text-xs font-semibold text-stone-700 block mb-1">লেনদেনের তারিখ *</label>
                      <input
                        type="date"
                        required
                        value={loanDate}
                        onChange={(e) => setLoanDate(e.target.value)}
                        className="w-full text-xs font-sans px-3 py-2 rounded-lg border border-stone-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-stone-50"
                      />
                    </div>
                  </div>

                  {/* Period Selection */}
                  <div>
                    <label className="text-xs font-semibold text-stone-700 block mb-1">হিসাব বিভাজন ক্যাটাগরি *</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setLoanPeriod('since_12_march')}
                        className={`py-2 px-2.5 rounded-lg text-xs font-semibold transition-all border flex flex-col items-center justify-center cursor-pointer ${
                          loanPeriod === 'since_12_march' 
                            ? 'bg-amber-100 border-amber-400 text-amber-955 font-bold' 
                            : 'bg-stone-50 text-stone-600 border-stone-200'
                        }`}
                      >
                        <span className="text-[10px] leading-tight">১২ মার্চ থেকে</span>
                        <span className="text-[8px] opacity-80 leading-tight">নতুন হিসাব</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setLoanPeriod('prior')}
                        className={`py-2 px-2.5 rounded-lg text-xs font-semibold transition-all border flex flex-col items-center justify-center cursor-pointer ${
                          loanPeriod === 'prior' 
                            ? 'bg-amber-100 border-amber-400 text-amber-955 font-bold' 
                            : 'bg-stone-50 text-stone-600 border-stone-200'
                        }`}
                      >
                        <span className="text-[10px] leading-tight">পুরাতন হিসাব</span>
                        <span className="text-[8px] opacity-80 leading-tight">১২ মার্চের পূর্বের</span>
                      </button>
                    </div>
                  </div>

                  {/* Note */}
                  <div>
                    <label className="text-xs font-semibold text-stone-700 block mb-1">সংক্ষিপ্ত বিবরণ/নোট</label>
                    <input
                      type="text"
                      placeholder="উদাঃ ব্যবসার প্রারম্ভে প্রদত্ত ঋণ"
                      value={loanNote}
                      onChange={(e) => setLoanNote(e.target.value)}
                      className="w-full text-xs px-3 py-2 rounded-lg border border-stone-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-stone-50"
                    />
                  </div>

                  <div className="pt-3 flex items-center justify-end gap-2 border-t border-stone-100">
                    <button
                      type="button"
                      onClick={() => setIsPostingModalOpen(false)}
                      className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-stone-600 rounded-lg text-xs font-semibold transition cursor-pointer"
                    >
                      বাতিল
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 bg-emerald-800 text-white hover:bg-emerald-950 border-b-2 border-emerald-950 text-xs font-bold shadow rounded-lg flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>পোস্টিং সম্পন্ন করুন ➡️</span>
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
