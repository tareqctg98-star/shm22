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
import { Member, LoanTransaction, PeriodType, PeriodLabelsConfig } from '../types';
import { formatBengaliCurrency, toBanglaNumber, getDigitalIdForMember, downloadElementAsImage, getPeriodLabels } from '../utils';

interface LoansProps {
  members: Member[];
  loans: LoanTransaction[];
  onAddLoan: (loan: Omit<LoanTransaction, 'id'>) => void;
  onUpdateLoan: (id: string, updatedData: any) => void;
  onDeleteLoan: (id: string) => void;
  selectedPeriod: 'all' | PeriodType;
  periodLabels?: PeriodLabelsConfig;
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
  periodLabels,
  userRole
}: LoansProps) {
  const activePeriodLabels = periodLabels || getPeriodLabels();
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
      <div className="border-b-2 border-[#0F213E] pb-5 mb-6 flex flex-col items-center text-center">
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
            <h2 className="text-lg sm:text-xl md:text-2xl font-black text-[#0F213E] leading-tight font-sans">
              অধ্যক্ষ ছৈয়দ শামশুল হুদা(রাঃ) স্মৃতি সংসদ
            </h2>
            <p className="text-xs text-slate-600 font-bold font-sans mt-0.5">
              সোনারগাঁও, ধামাইর হাট, রাঙ্গুনিয়া, চট্টগ্রাম।
            </p>
          </div>
        </div>
        <div className="w-full flex flex-col sm:flex-row sm:items-center sm:justify-between border-t border-dashed border-stone-300 pt-3 mt-1 text-[11px] text-slate-600 font-sans font-bold px-2 gap-2">
          <span className="text-stone-700">
            বিবরণী: <strong className="text-[#0F213E] font-extrabold">{title}</strong>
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
      note: editLoanNote.trim() || (editLoanType === 'give' ? 'এককালীন ঋণ প্রদান' : 'এককালীন ঋণ ফেরত পরিশোধ')
    });

    setEditingLoan(null);
    triggerNotification('ঋণের ট্রানজেকশন সফলভাবে সংশোধন করা হয়েছে!', 'success');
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
      note: loanNote.trim() || (loanType === 'give' ? 'এককালীন ঋণ প্রদান' : 'এককালীন ঋণ ফেরত পরিশোধ')
    });

    // Reset Form fields
    setLoanAmount('');
    setLoanNote('');
    if (borrowerType === 'outsider') {
      setOutsiderName('');
    }
    setIsPostingModalOpen(false);
    triggerNotification('এককালীন ঋণের তথ্যটি সফলভাবে পোস্টিং করা হয়েছে!', 'success');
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
                  {notification.message}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNotification(null)}
                className="w-full py-2.5 bg-[#0F213E] hover:bg-[#183259] text-white rounded-xl text-xs font-bold transition-all shadow-md active:scale-95 cursor-pointer font-sans"
              >
                ঠিক আছে (OK)
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Top Loan KPI summaries */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 print:hidden">
        <div className="bg-white rounded-xl shadow-xs p-5 border-l-4 border-[#C6933A] border-y border-r border-[#E5E0D3]">
          <span className="text-xs text-slate-500 block font-semibold">মোট এককালীন ঋণ প্রদান</span>
          <span className="text-2xl font-bold text-[#0F213E] block mt-2 font-mono tabular-nums">{formatBengaliCurrency(totalGiven)}</span>
          <span className="text-[10px] text-slate-500 mt-1 block">নির্বাচিত সময়কালে সমিতি থেকে বন্টনকৃত এককালীন ঋণ।</span>
        </div>
        <div className="bg-white rounded-xl shadow-xs p-5 border-l-4 border-emerald-600 border-y border-r border-[#E5E0D3]">
          <span className="text-xs text-slate-500 block font-semibold">মোট ঋণ ফেরত পরিশোধ</span>
          <span className="text-2xl font-bold text-emerald-700 block mt-2 font-mono tabular-nums">{formatBengaliCurrency(totalRecovered)}</span>
          <span className="text-[10px] text-slate-500 mt-1 block">নির্বাচিত সময়কালে প্রদত্ত ঋণ ফেরত গ্রহণ।</span>
        </div>
        <div className="bg-[#0F213E] text-white rounded-xl shadow-sm p-5 border border-[#1E355A]">
          <span className="text-xs text-[#D8A24A] font-bold block">বকেয়া ঋণের নিট স্থিতি (আউটস্ট্যান্ডিং)</span>
          <span className="text-2xl font-extrabold text-white block mt-2 font-mono tabular-nums">{formatBengaliCurrency(netOutstanding)}</span>
          <span className="text-[10px] text-slate-300 mt-1 block">মাঠে চলমান মোট বকেয়া এককালীন ঋণ।</span>
        </div>
      </div>

      {/* Quick Action Posting Form Trigger */}
      {isAdmin && (
        <div className="bg-[#0F213E] text-white rounded-2xl shadow-md border border-[#1E355A] p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 print:hidden">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 bg-[#162C4E] rounded-lg flex items-center justify-center text-[#D8A24A] shrink-0 border border-[#2B4670]">
              <Coins className="h-5 w-5" />
            </div>
            <div>
              <h4 className="text-sm font-extrabold text-[#D8A24A]">এককালীন ঋণ প্রদান ও ফেরত পোস্টিং</h4>
              <p className="text-[11px] text-slate-300">নতুন এককালীন ঋণ বিতরণ বা ঋণ ফেরত এন্ট্রি যুক্ত করুন</p>
            </div>
          </div>
          
          <button
            type="button"
            onClick={() => setIsPostingModalOpen(true)}
            className="w-full sm:w-auto py-2.5 px-5 rounded-xl bg-[#C6933A] hover:bg-[#B3812D] text-[#0F213E] font-extrabold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-sm active:scale-95 shrink-0 print:hidden"
          >
            <PlusCircle className="h-4 w-4" />
            <span>পোস্টিং এন্ট্রি করুন ➡️</span>
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

        {/* Left Section: Active Borrowers aggregate cards with loan states */}
        <div className="lg:col-span-12 xl:col-span-5 bg-white rounded-2xl shadow-xs p-4 sm:p-5 border border-[#E5E0D3] h-max print:hidden">
          <h3 className="text-sm font-bold text-[#0F213E] mb-4 flex items-center gap-1.5">
            <Users className="h-4.5 w-4.5 text-[#C6933A]" />
            ঋণগ্রহীতাদের বকেয়া ঋণ স্থিতি (ব্যক্তিগত খাতা)
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-3">
            {Object.keys(borrowerAggregates).length === 0 ? (
              <div className="col-span-full text-center py-6 text-stone-400 text-xs leading-relaxed">
                সমিতিতে কোনো সক্রিয় ঋণগ্রহীতার রেকর্ড নেই।
              </div>
            ) : (
              Object.values(borrowerAggregates).map((borrower, i) => (
                <div key={i} className="p-3.5 rounded-xl border border-[#E5E0D3] bg-[#FDFBF5] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-xs text-[#0F213E] truncate">{borrower.name}</span>
                      <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold ${
                        borrower.isMember 
                          ? 'bg-blue-100 text-blue-800 border border-blue-200' 
                          : 'bg-purple-100 text-purple-800 border border-purple-200'
                      }`}>
                        {borrower.isMember ? 'সদস্য' : 'বাইরের লোক'}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-500 font-sans block mt-1">
                      প্রদত্ত: {toBanglaNumber(borrower.totalGiven.toLocaleString())} | ফেরত: {toBanglaNumber(borrower.totalReceived.toLocaleString())}
                    </span>
                  </div>

                  <div className="text-right shrink-0">
                    <span className={`text-xs font-extrabold font-sans block ${
                      borrower.balance > 0 ? 'text-red-600' : 'text-emerald-700'
                    }`}>
                      {formatBengaliCurrency(borrower.balance)}
                    </span>
                    <span className="text-[9px] text-slate-400 block mt-0.5">বকেয়া স্থিতি</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right Section: All Loan history logs - subject to Global Filter */}
        <div id="loans-report-container" className="lg:col-span-12 xl:col-span-7 bg-white rounded-2xl shadow-xs p-4 sm:p-5 border border-[#E5E0D3] self-start print:col-span-12 print:w-full print:border-none print:shadow-none print:p-0">
          
          {renderReportHeader(
            "এককালীন ঋণ প্রদান ও ফেরতের বিবরণী খতিয়ান",
            `মেয়াদকাল বিভাগ: ${selectedPeriod === 'all' ? activePeriodLabels.allTitle : selectedPeriod === 'since_12_march' ? activePeriodLabels.sinceTitle : activePeriodLabels.priorTitle}`
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 mb-6 print-hide">
            <span className="flex items-center gap-1.5 text-sm font-bold text-[#0F213E]">
              <span>এককালীন ঋণ লেনদেন খতিয়ান</span>
              <span className="text-[10px] bg-slate-50 border border-slate-200 py-0.5 px-2 text-slate-600 rounded-full font-sans font-semibold">
                {toBanglaNumber(filteredLoans.length)} টি
              </span>
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="py-2 px-3 rounded-lg bg-[#0F213E] hover:bg-[#183259] text-white text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer shadow-sm active:scale-95"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>প্রিন্ট করুন</span>
              </button>
              <button
                type="button"
                onClick={() => downloadElementAsImage("loans-report-container", "এককালীন_ঋণ_খতিয়ান_রিপোর্ট")}
                className="py-2 px-3 rounded-lg bg-[#C6933A] hover:bg-[#B3812D] text-[#0F213E] text-[11px] font-extrabold flex items-center gap-1 transition-all cursor-pointer shadow-sm active:scale-95"
              >
                <Image className="h-3.5 w-3.5" />
                <span>ছবি ডাউনলোড (PNG)</span>
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-stone-200 bg-slate-50 text-[10px] text-slate-600 font-semibold font-sans">
                  <th className="py-2.5 px-2">তারিখ</th>
                  <th className="py-2.5 px-2">ঋণগ্রহীতা</th>
                  <th className="py-2.5 px-2">লেনদেনের ধরন</th>
                  <th className="py-2.5 px-2">সময়কাল বিভাগ</th>
                  <th className="py-2.5 px-2 text-right">ঋণ ফেরত (+)</th>
                  <th className="py-2.5 px-2 text-right">এককালীন ঋণ প্রদান (-)</th>
                  {isAdmin && <th className="py-2.5 px-2 text-right font-sans print:hidden">অ্যাকশন</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs text-slate-800">
                {filteredLoans.length === 0 ? (
                  <tr>
                    <td colSpan={isAdmin ? 7 : 6} className="py-8 text-center text-stone-400">
                      এই মেয়াদে কোনো লোন লেনদেন পাওয়া যায়নি!
                    </td>
                  </tr>
                ) : (
                  filteredLoans
                    .slice()
                    .sort((a,b) => b.date.localeCompare(a.date))
                    .map((l) => (
                      <tr key={l.id} className="hover:bg-amber-50/15 transition-all">
                        <td className="py-2.5 px-2 font-sans text-[11px] text-slate-600 whitespace-nowrap">{toBanglaNumber(l.date)}</td>
                        <td className="py-2.5 px-2">
                          <span className="font-bold block text-[#0F213E]">{l.borrowerName}</span>
                          <span className="text-[9px] text-stone-400 font-light max-w-[120px] truncate block">{l.note}</span>
                        </td>
                        <td className="py-2.5 px-2">
                          <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold whitespace-nowrap ${
                            l.type === 'give' 
                              ? 'bg-amber-100 text-amber-950' 
                              : 'bg-emerald-100 text-emerald-950'
                          }`}>
                            {l.type === 'give' ? 'এককালীন ঋণ প্রদান (-)' : 'ঋণ ফেরত (+)'}
                          </span>
                        </td>
                        <td className="py-2.5 px-2">
                          <span className="text-[9px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full font-bold block w-max">
                            {l.period === 'since_12_march' ? activePeriodLabels.sinceShort : activePeriodLabels.priorShort}
                          </span>
                        </td>
                        <td className="py-2.5 px-2 text-right font-bold text-emerald-700 font-sans whitespace-nowrap">
                          {l.type === 'receive' ? formatBengaliCurrency(l.amount) : '—'}
                        </td>
                        <td className="py-2.5 px-2 text-right font-bold text-amber-700 font-sans whitespace-nowrap">
                          {l.type === 'give' ? formatBengaliCurrency(l.amount) : '—'}
                        </td>
                        {isAdmin && (
                          <td className="py-2.5 px-2 text-right space-x-1 whitespace-nowrap print:hidden">
                            <button
                              type="button"
                              onClick={() => handleStartEditLoan(l)}
                              className="p-1.5 inline-flex items-center justify-center rounded bg-emerald-50 hover:bg-emerald-100 text-[#0F213E] transition cursor-pointer"
                              title="সম্পাদনা"
                            >
                              <Edit className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteLoanItem(l)}
                              className="p-1.5 inline-flex items-center justify-center rounded bg-red-50 hover:bg-red-100 text-red-600 transition cursor-pointer"
                              title="মুছে ফেলুন"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))
                )}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-stone-300 font-extrabold bg-[#F3F6FA] text-xs text-[#0F213E]">
                  <td colSpan={4} className="py-2.5 px-2 text-right font-bold">
                    সর্বমোট ঋণ হিসাব (চলতি মেয়াদে):
                  </td>
                  <td className="py-2.5 px-2 text-right text-emerald-800 font-bold font-mono">
                    {formatBengaliCurrency(totalRecovered)}
                  </td>
                  <td className="py-2.5 px-2 text-right text-amber-700 font-bold font-mono">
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
                className="relative bg-white rounded-2xl border border-stone-200 shadow-2xl max-w-lg w-full max-h-[90dvh] overflow-y-auto p-5 sm:p-6 z-10"
              >
                {/* Header title & Close Button */}
                <div className="pb-3 border-b border-stone-200 flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Coins className="h-5 w-5 text-[#C6933A]" />
                    <div>
                      <h3 className="text-sm md:text-base font-extrabold text-[#0F213E]">
                        এককালীন ঋণ প্রদান ও ফেরত পোস্টিং
                      </h3>
                    </div>
                  </div>
                  <button
                    onClick={() => setIsPostingModalOpen(false)}
                    className="p-1.5 rounded-lg hover:bg-stone-100 text-stone-400 hover:text-stone-700 transition cursor-pointer"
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
                        className={`py-2.5 px-3 rounded-lg text-xs font-bold transition-all border cursor-pointer ${
                          loanType === 'give' 
                            ? 'bg-[#C6933A] border-[#B3812D] text-[#0F213E] shadow-sm font-extrabold' 
                            : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
                        }`}
                      >
                        এককালীন ঋণ প্রদান (-)
                      </button>
                      <button
                        type="button"
                        onClick={() => setLoanType('receive')}
                        className={`py-2.5 px-3 rounded-lg text-xs font-bold transition-all border cursor-pointer ${
                          loanType === 'receive' 
                            ? 'bg-[#0F213E] border-[#0F213E] text-white shadow-sm font-extrabold' 
                            : 'bg-slate-50 text-[#0F213E] border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        ঋণ ফেরত পরিশোধ (+)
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
                        className={`py-2 px-3 rounded-md text-xs font-semibold transition-all border cursor-pointer ${
                          borrowerType === 'member' 
                            ? 'bg-[#0F213E] border-[#0F213E] text-white font-bold' 
                            : 'bg-stone-50 text-stone-600 border-stone-200'
                        }`}
                      >
                        সমিতির সদস্য
                      </button>
                      <button
                        type="button"
                        onClick={() => setBorrowerType('outsider')}
                        className={`py-2 px-3 rounded-md text-xs font-semibold transition-all border cursor-pointer ${
                          borrowerType === 'outsider' 
                            ? 'bg-[#0F213E] border-[#0F213E] text-white font-bold' 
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
                          className="w-full text-xs px-3 py-2.5 rounded-lg border border-stone-300 focus:outline-none focus:ring-2 focus:ring-[#C6933A] bg-stone-50 font-sans font-bold text-[#0F213E]"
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
                          className="w-full text-xs px-3 py-2.5 rounded-lg border border-stone-300 focus:outline-none focus:ring-2 focus:ring-[#C6933A] bg-stone-50"
                        />
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                        className="w-full text-xs font-sans px-3 py-2.5 rounded-lg border border-stone-300 focus:outline-none focus:ring-2 focus:ring-[#C6933A] bg-white"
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
                        className="w-full text-xs font-sans px-3 py-2.5 rounded-lg border border-stone-300 focus:outline-none focus:ring-2 focus:ring-[#C6933A] bg-stone-50"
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
                            ? 'bg-amber-100 border-amber-400 text-amber-950 font-bold' 
                            : 'bg-stone-50 text-stone-600 border-stone-200'
                        }`}
                      >
                        <span className="text-[10px] leading-tight">{activePeriodLabels.sinceShort}</span>
                        <span className="text-[8px] opacity-80 leading-tight">{activePeriodLabels.sinceDesc}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setLoanPeriod('prior')}
                        className={`py-2 px-2.5 rounded-lg text-xs font-semibold transition-all border flex flex-col items-center justify-center cursor-pointer ${
                          loanPeriod === 'prior' 
                            ? 'bg-amber-100 border-amber-400 text-amber-950 font-bold' 
                            : 'bg-stone-50 text-stone-600 border-stone-200'
                        }`}
                      >
                        <span className="text-[10px] leading-tight">{activePeriodLabels.priorShort}</span>
                        <span className="text-[8px] opacity-80 leading-tight">{activePeriodLabels.priorDesc}</span>
                      </button>
                    </div>
                  </div>

                  {/* Note */}
                  <div>
                    <label className="text-xs font-semibold text-stone-700 block mb-1">সংক্ষিপ্ত বিবরণ/নোট</label>
                    <input
                      type="text"
                      placeholder="উদাঃ ব্যবসার প্রারম্ভে এককালীন ঋণ"
                      value={loanNote}
                      onChange={(e) => setLoanNote(e.target.value)}
                      className="w-full text-xs px-3 py-2.5 rounded-lg border border-stone-300 focus:outline-none focus:ring-2 focus:ring-[#C6933A] bg-stone-50"
                    />
                  </div>

                  <div className="pt-3 flex items-center justify-end gap-2 border-t border-stone-100">
                    <button
                      type="button"
                      onClick={() => setIsPostingModalOpen(false)}
                      className="px-4 py-2.5 border border-slate-200 hover:bg-slate-50 text-stone-600 rounded-lg text-xs font-semibold transition cursor-pointer"
                    >
                      বাতিল
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2.5 bg-[#0F213E] text-white hover:bg-[#183259] border-b-2 border-[#C6933A] text-xs font-bold shadow rounded-lg flex items-center gap-1.5 cursor-pointer"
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

      {/* Edit & Delete Modals for Loans */}
      <AnimatePresence>
        {editingLoan && (
          <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <div className="fixed inset-0 cursor-pointer" onClick={() => setEditingLoan(null)} />
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 15 }}
              className="relative bg-white rounded-2xl border border-stone-200 shadow-2xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-6 z-10 font-sans text-stone-800"
            >
              <div className="pb-3 border-b border-stone-200 flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Edit className="h-5 w-5 text-[#0F213E]" />
                  <h3 className="text-sm font-extrabold text-[#0F213E]">ঋণের তথ্য সংশোধন ✏️</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingLoan(null)}
                  className="p-1 rounded-lg hover:bg-stone-100 text-stone-400 hover:text-stone-700 transition cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <form onSubmit={handleSaveEditLoan} className="space-y-4 text-xs font-semibold">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setEditLoanType('give')}
                    className={`py-2 px-3 rounded-lg font-bold border cursor-pointer ${
                      editLoanType === 'give' ? 'bg-[#C6933A] border-[#B3812D] text-[#0F213E]' : 'bg-stone-50 text-stone-600 border-stone-200'
                    }`}
                  >
                    এককালীন ঋণ প্রদান (-)
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditLoanType('receive')}
                    className={`py-2 px-3 rounded-lg font-bold border cursor-pointer ${
                      editLoanType === 'receive' ? 'bg-[#0F213E] border-[#0F213E] text-white' : 'bg-stone-50 text-stone-600 border-stone-200'
                    }`}
                  >
                    ঋণ ফেরত (+)
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-stone-600 block mb-1">টাকার পরিমাণ *</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      value={editLoanAmount}
                      onChange={(e) => setEditLoanAmount(cleanAndConvertDigits(e.target.value))}
                      className="w-full text-xs p-2.5 rounded-lg border border-stone-300 font-mono font-bold outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-stone-600 block mb-1">তারিখ *</label>
                    <input
                      type="date"
                      required
                      value={editLoanDate}
                      onChange={(e) => setEditLoanDate(e.target.value)}
                      className="w-full text-xs p-2.5 rounded-lg border border-stone-300 outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-stone-600 block mb-1">বিবরণ / নোট</label>
                  <input
                    type="text"
                    value={editLoanNote}
                    onChange={(e) => setEditLoanNote(e.target.value)}
                    className="w-full text-xs p-2.5 rounded-lg border border-stone-300 outline-none"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-stone-100">
                  <button
                    type="button"
                    onClick={() => setEditingLoan(null)}
                    className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl transition cursor-pointer"
                  >
                    বাতিল
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#0F213E] hover:bg-[#183259] text-white rounded-xl transition cursor-pointer shadow-md"
                  >
                    হালনাগাদ
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {deleteLoanItem && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-red-200 space-y-4 font-sans text-stone-800"
            >
              <div className="flex items-center gap-3 text-red-700 pb-2 border-b border-stone-100">
                <Trash2 className="h-5 w-5" />
                <h3 className="text-sm font-extrabold text-stone-900">ঋণের রেকর্ড ডিলিট নিশ্চিতকরণ 🚨</h3>
              </div>
              <p className="text-xs text-stone-600 leading-relaxed font-semibold">
                ঋণগ্রহীতাঃ <span className="font-bold text-stone-900">{deleteLoanItem.borrowerName}</span><br />
                পরিমাণঃ <span className="font-bold text-red-600">{formatBengaliCurrency(deleteLoanItem.amount)}</span>
              </p>
              <div className="flex items-center gap-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setDeleteLoanItem(null)}
                  className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl text-[11px] transition cursor-pointer font-bold"
                >
                  বাতিল
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteLoan}
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-[11px] transition cursor-pointer shadow-md font-bold"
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
