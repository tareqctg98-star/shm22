import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  UserPlus, 
  Calendar,
  Search, 
  User, 
  Phone, 
  MapPin, 
  PlusCircle, 
  ArrowUpRight, 
  ArrowDownRight, 
  Notebook,
  DollarSign,
  Camera,
  Printer,
  ArrowLeft,
  Check,
  CheckCircle2,
  CreditCard,
  QrCode,
  Award,
  ShieldCheck,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  FileText,
  Trash2,
  Image as ImageIcon,
  Coins,
  Upload,
  Download,
  Edit,
  X
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { Member, DepositTransaction, LoanTransaction, IncomeTransaction, ExpenseTransaction, PeriodType, PeriodLabelsConfig } from '../types';
import { formatBengaliCurrency, toBanglaNumber, calculateSummary, getAppLanguage, getDigitalIdForMember, downloadElementAsImage, getPeriodLabels } from '../utils';
const shmLogo = typeof window !== 'undefined' ? (localStorage.getItem('sh_custom_logo') || '/icon.svg') : '/icon.svg';

interface MembersProps {
  members: Member[];
  deposits: DepositTransaction[];
  loans: LoanTransaction[];
  incomes: IncomeTransaction[];
  expenses: ExpenseTransaction[];
  onAddMember: (member: Member) => void;
  onUpdateMember: (member: Member) => void;
  onAddDeposit: (deposit: Omit<DepositTransaction, 'id'>) => void;
  onAddLoan: (loan: Omit<LoanTransaction, 'id'>) => void;
  onDeleteMember: (id: string) => void;
  onBatchImport: (members: Member[], deposits: DepositTransaction[]) => void;
  onUpdateDeposit: (id: string, updatedData: any) => void;
  onDeleteDeposit: (id: string) => void;
  selectedPeriod: 'all' | PeriodType;
  periodLabels?: PeriodLabelsConfig;
  setActiveTab?: (tab: 'dashboard' | 'members' | 'loans' | 'transactions' | 'bank' | 'reports' | 'data_manager' | 'settings') => void;
  userRole?: 'admin' | 'member' | null;
}

const PRESET_GRADIENTS = [
  { id: 'g-navy', name: 'রয়্যাল নেভি', class: 'from-[#0F213E] to-[#1A3561] text-[#D8A24A]' },
  { id: 'g-gold', name: 'সোহরাওয়ার্দী গোল্ড', class: 'from-[#C6933A] to-[#8C6219] text-white' },
  { id: 'g-emerald', name: 'শ্যামল বাংলা', class: 'from-emerald-700 to-emerald-950 text-white' },
  { id: 'g-teal', name: 'যমুনা নীল', class: 'from-teal-700 to-cyan-950 text-white' },
  { id: 'g-crimson', name: 'অগ্নিবীণা', class: 'from-rose-700 to-red-950 text-white' },
  { id: 'g-slate', name: 'স্লেট মেটাল', class: 'from-slate-700 to-zinc-900 text-white' }
];

const cleanAndConvertDigits = (val: string) => {
  const banglaDigits = {'০':'0','১':'1','২':'2','৩':'3','৪':'4','৫':'5','৬':'6','৭':'7','৮':'8','৯':'9'};
  let cleaned = val.replace(/[০-৯]/g, (match) => banglaDigits[match as keyof typeof banglaDigits] || match);
  cleaned = cleaned.replace(/[^0-9.]/g, '');
  return cleaned;
};

const cleanAndConvertId = (val: string) => {
  const banglaDigits = {'০':'0','১':'1','২':'2','৩':'3','৪':'4','৫':'5','৬':'6','৭':'7','৮':'8','৯':'9'};
  let cleaned = val.replace(/[০-৯]/g, (match) => banglaDigits[match as keyof typeof banglaDigits] || match);
  cleaned = cleaned.replace(/[^0-9]/g, '');
  return cleaned;
};

const BENGALI_MONTH_NAMES = [
  'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
  'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'
];

// Calculate member deposit status from Dec 2024 baseline (60,500 BDT) + 500 BDT/month ongoing
const calculateMemberDepositDueStatus = (netDepositedAll: number, referenceDate: Date = new Date()) => {
  const BASE_DEC_2024 = 60500;
  const MONTHLY_RATE = 500;
  const currentYear = referenceDate.getFullYear();
  const currentMonthIdx = referenceDate.getMonth(); // 0..11
  const ongoingMonths = Math.max(0, (currentYear - 2024) * 12 + (currentMonthIdx - 11));
  const ongoingExpected = ongoingMonths * MONTHLY_RATE;
  const totalExpectedTillNow = BASE_DEC_2024 + ongoingExpected;
  const diff = totalExpectedTillNow - netDepositedAll;
  const dueAmount = Math.max(0, diff);
  const advanceAmount = Math.max(0, -diff);

  const baseCovered = Math.min(BASE_DEC_2024, Math.max(0, netDepositedAll));
  const baseDue = Math.max(0, BASE_DEC_2024 - baseCovered);
  const paidAfterBase = Math.max(0, netDepositedAll - BASE_DEC_2024);
  const paidOngoingMonths = Math.floor(paidAfterBase / MONTHLY_RATE);
  const ongoingDue = Math.max(0, ongoingExpected - paidAfterBase);

  const dueWholeMonths = Math.floor(dueAmount / MONTHLY_RATE);
  const dueRemainder = dueAmount % MONTHLY_RATE;
  const advanceWholeMonths = Math.floor(advanceAmount / MONTHLY_RATE);
  const advanceRemainder = advanceAmount % MONTHLY_RATE;

  const dueMonthsEquivalent = dueAmount > 0 ? Math.round((dueAmount / MONTHLY_RATE) * 10) / 10 : 0;
  const advanceMonthsEquivalent = advanceAmount > 0 ? Math.round((advanceAmount / MONTHLY_RATE) * 10) / 10 : 0;

  let monthStatusBadge = 'হালনাগাদ (০ মাস)';
  if (dueAmount > 0) {
    if (dueRemainder === 0) {
      monthStatusBadge = `${toBanglaNumber(dueWholeMonths)} মাস বকেয়া`;
    } else if (dueWholeMonths > 0) {
      monthStatusBadge = `${toBanglaNumber(dueWholeMonths)} মাস + ${formatBengaliCurrency(dueRemainder)} বকেয়া`;
    } else {
      monthStatusBadge = `${formatBengaliCurrency(dueRemainder)} বকেয়া`;
    }
  } else if (advanceAmount > 0) {
    if (advanceRemainder === 0) {
      monthStatusBadge = `${toBanglaNumber(advanceWholeMonths)} মাস অগ্রিম`;
    } else if (advanceWholeMonths > 0) {
      monthStatusBadge = `${toBanglaNumber(advanceWholeMonths)} মাস + ${formatBengaliCurrency(advanceRemainder)} অগ্রিম`;
    } else {
      monthStatusBadge = `${formatBengaliCurrency(advanceRemainder)} অগ্রিম`;
    }
  }

  const coveragePercent = totalExpectedTillNow > 0
    ? Math.min(100, Math.max(0, Math.round((netDepositedAll / totalExpectedTillNow) * 100)))
    : 100;
  const currentMonthLabel = `${BENGALI_MONTH_NAMES[currentMonthIdx]} ${toBanglaNumber(currentYear)}`;

  return {
    baseTarget: BASE_DEC_2024,
    monthlyRate: MONTHLY_RATE,
    ongoingMonths,
    ongoingExpected,
    totalExpectedTillNow,
    dueAmount,
    advanceAmount,
    baseCovered,
    baseDue,
    paidAfterBase,
    paidOngoingMonths,
    ongoingDue,
    dueWholeMonths,
    dueRemainder,
    advanceWholeMonths,
    advanceRemainder,
    dueMonthsEquivalent,
    advanceMonthsEquivalent,
    monthStatusBadge,
    coveragePercent,
    currentMonthLabel
  };
};

export default function Members({
  members,
  deposits,
  loans,
  incomes,
  expenses,
  onAddMember,
  onUpdateMember,
  onAddDeposit,
  onAddLoan,
  onDeleteMember,
  onBatchImport,
  onUpdateDeposit,
  onDeleteDeposit,
  selectedPeriod,
  periodLabels,
  setActiveTab,
  userRole
}: MembersProps) {
  // Local UI State
  const activePeriodLabels = periodLabels || getPeriodLabels();
  const isAdmin = userRole ? userRole === 'admin' : (typeof window !== 'undefined' && localStorage.getItem('sh_user_role') === 'admin');

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(members[0]?.id || null);
  const [viewMode, setViewMode] = useState<'split' | 'profile'>('split');

  // Form State for creating new Member
  const [isRegisterFormOpen, setIsRegisterFormOpen] = useState(false);
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberId, setNewMemberId] = useState('');
  const [newMemberMobile, setNewMemberMobile] = useState('');
  const [newMemberAddress, setNewMemberAddress] = useState('');

  // Editing profile details form state
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editName, setEditName] = useState('');
  const [editMobile, setEditMobile] = useState('');
  const [editAddress, setEditAddress] = useState('');

  // Form State for Deposit Transaction posting
  const [postingCategory, setPostingCategory] = useState<'deposit' | 'loan'>('deposit');
  const [depType, setDepType] = useState<'deposit' | 'return'>('deposit');
  const [loanType, setLoanType] = useState<'give' | 'receive'>('give');
  const [depAmount, setDepAmount] = useState('');
  const [depDate, setDepDate] = useState(new Date().toISOString().split('T')[0]);
  const [depPeriod, setDepPeriod] = useState<PeriodType>('since_12_march');
  const [depNote, setDepNote] = useState('');

  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Deposit Edit & Delete states
  const [editingDeposit, setEditingDeposit] = useState<DepositTransaction | null>(null);
  const [deleteDepositItem, setDeleteDepositItem] = useState<DepositTransaction | null>(null);
  const [editDepType, setEditDepType] = useState<'deposit' | 'return'>('deposit');
  const [editDepAmount, setEditDepAmount] = useState('');
  const [editDepDate, setEditDepDate] = useState('');
  const [editDepPeriod, setEditDepPeriod] = useState<PeriodType>('since_12_march');
  const [editDepNote, setEditDepNote] = useState('');

  const handleStartEditDeposit = (d: DepositTransaction) => {
    setEditingDeposit(d);
    setEditDepType(d.type);
    setEditDepAmount(d.amount.toString());
    setEditDepDate(d.date);
    setEditDepPeriod(d.period);
    setEditDepNote(d.note);
  };

  const handleSaveEditDeposit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDeposit) return;
    const amount = parseFloat(editDepAmount);
    if (isNaN(amount) || amount <= 0) {
      triggerNotification('সঠিক টাকার অঙ্ক প্রদান করুন।', 'error');
      return;
    }
    onUpdateDeposit(editingDeposit.id, {
      type: editDepType,
      amount,
      date: editDepDate,
      period: editDepPeriod,
      note: editDepNote.trim() || (editDepType === 'deposit' ? 'আমানত পোস্টিং সংশোধন করা হয়েছে' : 'ফেরত পোস্টিং সংশোধন করা হয়েছে')
    });
    setEditingDeposit(null);
    triggerNotification('আমানতের তথ্য সফলভাবে সংশোধন করা হয়েছে!', 'success');
  };

  const handleConfirmDeleteDeposit = () => {
    if (!deleteDepositItem) return;
    onDeleteDeposit(deleteDepositItem.id);
    setDeleteDepositItem(null);
    triggerNotification('আমানতের তথ্যটি সফলভাবে মুছে ফেলা হয়েছে!', 'success');
  };
  
  // Profile Card Modal
  const [isCardPreviewOpen, setIsCardPreviewOpen] = useState(false);
  const [isStatementPreviewOpen, setIsStatementPreviewOpen] = useState(false);

  // Passbook A4 Stage & "লভ্যাংশ ও বকেয়া" Visibility / Export Permission States
  const [showProfitAndDueInPassbook, setShowProfitAndDueInPassbook] = useState(true);
  const [exportPermissionModal, setExportPermissionModal] = useState<{ format: 'png' | 'pdf' } | null>(null);
  const [pendingProfitChoice, setPendingProfitChoice] = useState(true);
  const [isExportingImage, setIsExportingImage] = useState(false);
  const [a4FitToScreen, setA4FitToScreen] = useState(true);
  const [a4StageWidth, setA4StageWidth] = useState(820);
  const [a4SheetHeight, setA4SheetHeight] = useState(1123);
  const passbookStageRef = useRef<HTMLDivElement>(null);
  const a4SheetRef = useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (viewMode !== 'profile') return;
    const measure = () => {
      if (passbookStageRef.current) {
        setA4StageWidth(passbookStageRef.current.clientWidth);
      }
      if (a4SheetRef.current) {
        setA4SheetHeight(Math.max(1123, a4SheetRef.current.scrollHeight));
      }
    };
    measure();
    const raf = requestAnimationFrame(measure);
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(measure);
      if (passbookStageRef.current) ro.observe(passbookStageRef.current);
      if (a4SheetRef.current) ro.observe(a4SheetRef.current);
    }
    window.addEventListener('resize', measure);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', measure);
      if (ro) ro.disconnect();
    };
  }, [viewMode, selectedMemberId, showProfitAndDueInPassbook, selectedPeriod, deposits.length, loans.length]);

  const a4Scale =
    a4FitToScreen && a4StageWidth > 0 && a4StageWidth < 810
      ? Math.max(0.32, (a4StageWidth - 16) / 794)
      : 1;

  // Posting Transaction Modal
  const [isPostingModalOpen, setIsPostingModalOpen] = useState(false);

  // Delete Member Confirmation dialogue state
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);

  // Mobile Back Button / Navigation handling to exit profile view or close posting modal
  React.useEffect(() => {
    if (viewMode === 'profile') {
      window.location.hash = 'profile';
      const handleHashChange = () => {
        if (window.location.hash !== '#profile') {
          setViewMode('split');
        }
      };
      window.addEventListener('hashchange', handleHashChange);
      return () => {
        window.removeEventListener('hashchange', handleHashChange);
      };
    } else {
      if (window.location.hash === '#profile') {
        window.location.hash = '';
      }
    }
  }, [viewMode]);

  React.useEffect(() => {
    if (isPostingModalOpen) {
      window.location.hash = 'posting';
      const handleHashChange = () => {
        if (window.location.hash !== '#posting') {
          setIsPostingModalOpen(false);
        }
      };
      window.addEventListener('hashchange', handleHashChange);
      return () => {
        window.removeEventListener('hashchange', handleHashChange);
      };
    } else {
      if (window.location.hash === '#posting') {
        window.location.hash = '';
      }
    }
  }, [isPostingModalOpen]);


  // Excel file upload & download refs
  const excelFileInputRef = useRef<HTMLInputElement>(null);

  // Export member data to Excel format matching the requested design and columns
  const handleExportToExcel = () => {
    try {
      const exportData = members.map(m => {
        // Calculate prior deposit balance sum (Treat 'Old Deposits' as deposits from previous accounting period)
        const priorDeposits = deposits.filter(d => d.memberId === m.id && d.period === 'prior');
        const totalPriorDeposit = priorDeposits
          .filter(d => d.type === 'deposit')
          .reduce((sum, item) => sum + item.amount, 0);
        const totalPriorReturn = priorDeposits
          .filter(d => d.type === 'return')
          .reduce((sum, item) => sum + item.amount, 0);
        
        const oldDepositAmount = totalPriorDeposit - totalPriorReturn;

        return {
          'সদস্য আইডি': m.id,
          'সদস্যের নাম': m.name,
          'মোবাইল নাম্বার': m.mobile || '',
          'পুরাতন আমানত': oldDepositAmount,
          'ঠিকানা': m.address || ''
        };
      });

      const worksheet = XLSX.utils.json_to_sheet(exportData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'সদস্য তালিকা ও পুরাতন আমানত');
      XLSX.writeFile(workbook, `members_ledger_savings_${new Date().toISOString().split('T')[0]}.xlsx`);

      triggerNotification('সদস্য খতিয়ান সফলভাবে এক্সেল ফাইলে এক্সপোর্ট করা হয়েছে!', 'success');
    } catch (err) {
      console.error(err);
      triggerNotification('এক্সেল এক্সপোর্ট করতে সমস্যা হয়েছে!', 'error');
    }
  };

  // Import member records and their old deposits from Excel file
  const handleImportFromExcel = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const workbook = XLSX.read(bstr, { type: 'binary' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        
        const rawJsonData = XLSX.utils.sheet_to_json<any>(worksheet);
        
        if (rawJsonData.length === 0) {
          triggerNotification('এক্সেল ফাইলে কোনো ডেটা পাওয়া যায়নি!', 'error');
          return;
        }

        const importedMembers: Member[] = [];
        const importedDeposits: DepositTransaction[] = [];

        rawJsonData.forEach((row: any, idx: number) => {
          const idVal = String(row['সদস্য আইডি'] || row['সদস্য কোড'] || row['Member ID'] || row['ID'] || '').trim();
          const nameVal = String(row['সদস্যের নাম'] || row['নাম'] || row['Member Name'] || row['Name'] || '').trim();
          const mobileVal = String(row['মোবাইল নাম্বার'] || row['মোবাইল'] || row['Mobile'] || row['Phone'] || '').trim();
          let rawOldDeposit = row['পুরাতন আমানত'] || row['পূর্বের আমানত'] || row['Old Deposit'] || row['Prior Deposit'] || '0';
          const addressVal = String(row['ঠিকানা'] || row['Address'] || '').trim();

          if (!nameVal) {
            return;
          }

          const cleanId = idVal || `M${String(101 + idx)}`;
          
          let parsedDeposit = 0;
          if (typeof rawOldDeposit === 'string') {
            parsedDeposit = parseFloat(cleanAndConvertDigits(rawOldDeposit)) || 0;
          } else if (typeof rawOldDeposit === 'number') {
            parsedDeposit = rawOldDeposit;
          }

          const nextMember: Member = {
            id: cleanId,
            name: nameVal,
            mobile: mobileVal,
            address: addressVal,
            createdAt: new Date().toISOString().split('T')[0]
          };

          importedMembers.push(nextMember);

          if (parsedDeposit > 0) {
            const nextDeposit: DepositTransaction = {
              id: `dep-prior-${cleanId}-${Date.now()}-${idx}`,
              memberId: cleanId,
              amount: parsedDeposit,
              type: 'deposit',
              date: '2025-03-11', // Representing previous accounting period (prior to March 12, 2025)
              period: 'prior',
              note: 'পুরাতন আমানত (এক্সেল ইমপোর্ট)'
            };
            importedDeposits.push(nextDeposit);
          }
        });

        if (importedMembers.length === 0) {
          triggerNotification('সদস্য তথ্য আমদানীকৃত এক্সেল ফাইলে পাওয়া যায়নি।', 'error');
          return;
        }

        onBatchImport(importedMembers, importedDeposits);
        triggerNotification(`সফলভাবে ${toBanglaNumber(importedMembers.length)} জন সদস্যের তথ্য ও পুরাতন আমানত ইমপোর্ট করা হয়েছে!`, 'success');
        
        if (importedMembers.length > 0) {
          setSelectedMemberId(importedMembers[0].id);
        }
      } catch (err) {
        console.error(err);
        triggerNotification('এক্সেল ফাইলটি পার্সিং করতে সমস্যা হয়েছে। অনুগ্রহ করে সঠিক ফরম্যাট নিশ্চিত করুন।', 'error');
      }
    };

    reader.readAsBinaryString(file);
    e.target.value = '';
  };

  const handleDeleteMemberConfirm = () => {
    if (!selectedMember) return;
    onDeleteMember(selectedMember.id);
    setIsDeleteConfirmOpen(false);
    
    // Clear selection
    const remaining = members.filter(m => m.id !== selectedMember.id);
    if (remaining.length > 0) {
      setSelectedMemberId(remaining[0].id);
    } else {
      setSelectedMemberId(null);
    }
    setViewMode('split');
    triggerNotification('সদস্যের রেকর্ড ও আমানতের খতিয়ান সফলভাবে মুছে ফেলা হয়েছে!', 'success');
  };

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Filter members by search input
  const filteredMembers = members.filter(m => 
    m.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    m.mobile.includes(searchQuery) ||
    m.id.includes(searchQuery)
  );

  // Find currently selected member details
  const selectedMember = members.find(m => m.id === selectedMemberId);

  // Calculate dynamic member loans (all-time for outstanding balance + period-filtered for passbook view)
  const selectedMemberLoans = loans.filter(l => l.memberId === selectedMemberId);
  const periodMemberLoans = selectedMemberLoans.filter(l => selectedPeriod === 'all' || l.period === selectedPeriod);
  const memberTotalLoanGiven = selectedMemberLoans
    .filter(l => l.type === 'give')
    .reduce((sum, item) => sum + item.amount, 0);
  const memberTotalLoanRecovered = selectedMemberLoans
    .filter(l => l.type === 'receive')
    .reduce((sum, item) => sum + item.amount, 0);
  const memberOutstandingLoan = memberTotalLoanGiven - memberTotalLoanRecovered;

  // Filter deposits belonging to this specific member based on the main period selection
  const selectedMemberDeposits = deposits.filter(d => {
    if (d.memberId !== selectedMemberId) return false;
    if (selectedPeriod === 'all') return true;
    return d.period === selectedPeriod;
  });

  // Calculate totals specifically for this member (subject to selected period)
  const memberTotalDeposited = selectedMemberDeposits
    .filter(d => d.type === 'deposit')
    .reduce((sum, item) => sum + item.amount, 0);

  const memberTotalReturned = selectedMemberDeposits
    .filter(d => d.type === 'return')
    .reduce((sum, item) => sum + item.amount, 0);

  const memberBalance = memberTotalDeposited - memberTotalReturned;

  const memberTotalInflowAll = selectedMember ? deposits
    .filter(d => d.memberId === selectedMember.id && d.type === 'deposit')
    .reduce((sum, item) => sum + item.amount, 0) : 0;

  const memberTotalOutflowAll = selectedMember ? deposits
    .filter(d => d.memberId === selectedMember.id && d.type === 'return')
    .reduce((sum, item) => sum + item.amount, 0) : 0;

  const memberBalanceAll = memberTotalInflowAll - memberTotalOutflowAll;

  // Build unified chronological passbook rows combining deposits & period-filtered one-time loans
  const unifiedPassbookRows = (() => {
    type PassbookEntry =
      | { kind: 'deposit'; id: string; date: string; description: string; depositAmt: number; returnAmt: number; loanAmt: number; loanRecAmt: number; period: PeriodType; rawDeposit: DepositTransaction }
      | { kind: 'loan'; id: string; date: string; description: string; depositAmt: number; returnAmt: number; loanAmt: number; loanRecAmt: number; period: PeriodType; rawLoan: LoanTransaction };

    const entries: PassbookEntry[] = [
      ...selectedMemberDeposits.map((d) => ({
        kind: 'deposit' as const,
        id: `dep-${d.id}`,
        date: d.date,
        description: d.note || (d.type === 'deposit' ? 'সঞ্চয় জমা' : 'সঞ্চয় ফেরত'),
        depositAmt: d.type === 'deposit' ? d.amount : 0,
        returnAmt: d.type === 'return' ? d.amount : 0,
        loanAmt: 0,
        loanRecAmt: 0,
        period: d.period,
        rawDeposit: d
      })),
      ...periodMemberLoans.map((l) => ({
        kind: 'loan' as const,
        id: `loan-${l.id}`,
        date: l.date,
        description:
          l.note ||
          (l.type === 'give' ? 'এককালীন ঋণ প্রদান' : 'এককালীন ঋণ ফেরত পরিশোধ'),
        depositAmt: 0,
        returnAmt: 0,
        loanAmt: l.type === 'give' ? l.amount : 0,
        loanRecAmt: l.type === 'receive' ? l.amount : 0,
        period: l.period,
        rawLoan: l
      }))
    ];

    entries.sort((a, b) => {
      const dateCmp = a.date.localeCompare(b.date);
      if (dateCmp !== 0) return dateCmp;
      // Show savings entries before loans on same day for neat balance flow
      if (a.kind !== b.kind) return a.kind === 'deposit' ? -1 : 1;
      return a.id.localeCompare(b.id);
    });

    let runningSavings = 0;
    return entries.map((entry) => {
      runningSavings += entry.depositAmt - entry.returnAmt;
      return { ...entry, balance: runningSavings };
    });
  })();

  const periodLoanDisbursed = periodMemberLoans
    .filter(l => l.type === 'give')
    .reduce((sum, l) => sum + l.amount, 0);
  const periodLoanRecovered = periodMemberLoans
    .filter(l => l.type === 'receive')
    .reduce((sum, l) => sum + l.amount, 0);

  // Proportional Profit calculation: (member deposit / association total deposits) * association net profit
  const currentMemberDeposit = selectedPeriod === 'all' ? memberBalanceAll : memberBalance;
  const associationSummary = calculateSummary(selectedPeriod, deposits, loans, incomes, expenses, []);
  const associationDeposits = associationSummary.netDeposits; // Net deposits = total deposits - total returns
  const associationNetProfit = associationSummary.netProfit;

  const proportionalProfit = (associationDeposits > 0 && currentMemberDeposit > 0)
    ? (currentMemberDeposit / associationDeposits) * associationNetProfit
    : 0;

  const roundedProfit = Math.round((proportionalProfit + Number.EPSILON) * 100) / 100;

  // Member Deposit Target & Due/Advance Months Calculation (Dec 2024 base 60,500 + 500/month)
  const depositDueStatus = calculateMemberDepositDueStatus(memberBalanceAll);

  // Handle Registration of new Member
  const handleRegisterMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemberName || !newMemberId || !newMemberMobile) {
      triggerNotification('অনুগ্রহ করে নাম, সদস্য আইডি এবং মোবাইল নাম্বার প্রদান করুন।', 'error');
      return;
    }

    if (members.some(m => m.id === newMemberId)) {
      triggerNotification('এই সদস্য আইডিটি ইতিপূর্বে ব্যবহার করা হয়েছে। ভিন্ন আইডি দিন।', 'error');
      return;
    }

    // Assign a random preset gradient as default avatar
    const randomPreset = PRESET_GRADIENTS[Math.floor(Math.random() * PRESET_GRADIENTS.length)].id;

    const newMember: Member = {
      id: newMemberId.trim(),
      name: newMemberName.trim(),
      mobile: newMemberMobile.trim(),
      address: newMemberAddress.trim() || 'ছৈলা গ্রাম',
      createdAt: new Date().toISOString().split('T')[0],
      avatarUrl: randomPreset
    };

    onAddMember(newMember);
    setSelectedMemberId(newMember.id);
    
    // Reset Form
    setNewMemberName('');
    setNewMemberId('');
    setNewMemberMobile('');
    setNewMemberAddress('');
    setIsRegisterFormOpen(false);
    
    triggerNotification('সদস্য সফলভাবে নিবন্ধিত হয়েছে!', 'success');
  };

  // Profile fields quick edit
  const handleStartEditProfile = () => {
    if (!selectedMember) return;
    setEditName(selectedMember.name);
    setEditMobile(selectedMember.mobile);
    setEditAddress(selectedMember.address);
    setIsEditingProfile(true);
  };

  const handleSaveProfile = () => {
    if (!selectedMember) return;
    if (!editName || !editMobile) {
      triggerNotification('অনুগ্রহ করে নাম এবং মোবাইল নাম্বার খালি রাখবেন না।', 'error');
      return;
    }
    const updated = {
      ...selectedMember,
      name: editName.trim(),
      mobile: editMobile.trim(),
      address: editAddress.trim()
    };
    onUpdateMember(updated);
    setIsEditingProfile(false);
    triggerNotification('সদস্যের তথ্য সফলভাবে হালনাগাদ করা হয়েছে!', 'success');
  };

  // Photo uploads change handler
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!selectedMember) return;
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        triggerNotification('অনুগ্রহ করে ২ এমবির ছোট সাইজের ছবি নির্বাচন করুন।', 'error');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          const updated = { ...selectedMember, avatarUrl: reader.result };
          onUpdateMember(updated);
          triggerNotification('সদস্য প্রোফাইল ছবি সফলভাবে যুক্ত হয়েছে!', 'success');
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSetPresetGradient = (gradientId: string) => {
    if (!selectedMember) return;
    const updated = { ...selectedMember, avatarUrl: gradientId };
    onUpdateMember(updated);
    triggerNotification('প্রফাইল ব্যাকগ্রাউন্ড হালনাগাদ করা হয়েছে!', 'success');
  };

  // Handle Posting Deposit/Return Transaction
  const handlePostDeposit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMemberId || !selectedMember) {
      triggerNotification('অনুগ্রহ করে আগে একজন সদস্য নির্বাচন করুন।', 'error');
      return;
    }
    const amount = parseFloat(depAmount);
    if (isNaN(amount) || amount <= 0) {
      triggerNotification('সদস্য খতিয়ানে সঠিক টাকার অঙ্ক প্রদান করুন।', 'error');
      return;
    }

    if (postingCategory === 'loan') {
      // Safety checks: Cannot recover more than outstanding balance of a borrower
      if (loanType === 'receive') {
        const selectedMemberLoans = loans.filter(l => l.memberId === selectedMemberId);
        const memberTotalLoanGiven = selectedMemberLoans
          .filter(l => l.type === 'give')
          .reduce((sum, item) => sum + item.amount, 0);
        const memberTotalLoanRecovered = selectedMemberLoans
          .filter(l => l.type === 'receive')
          .reduce((sum, item) => sum + item.amount, 0);
        const memberOutstandingLoan = memberTotalLoanGiven - memberTotalLoanRecovered;

        if (amount > memberOutstandingLoan) {
          triggerNotification(
            `জমা ভুল হয়েছে! এই সদস্যের সর্বোচ্চ বকেয়া লোন ${formatBengaliCurrency(memberOutstandingLoan)}।`,
            'error'
          );
          return;
        }
      }

      onAddLoan({
        borrowerName: selectedMember.name,
        memberId: selectedMemberId,
        type: loanType,
        amount,
        date: depDate,
        period: depPeriod,
        note: depNote.trim() || (loanType === 'give' ? 'এককালীন ঋণ প্রদান' : 'ঋণ ফেরত পরিশোধ')
      });

      // Reset fields
      setDepAmount('');
      setDepNote('');
      setIsPostingModalOpen(false);
      triggerNotification(loanType === 'give' ? 'এককালীন ঋণ প্রদান সফলভাবে পোস্টিং হয়েছে!' : 'ঋণ ফেরত পরিশোধ সফলভাবে পোস্টিং হয়েছে!', 'success');
      return;
    }

    // Safety check: Cannot refund more than member's cumulative balance
    if (depType === 'return') {
      const historicalDeposits = deposits.filter(d => d.memberId === selectedMemberId);
      const totalDepAll = historicalDeposits.filter(d => d.type === 'deposit').reduce((s, i) => s + i.amount, 0);
      const totalRetAll = historicalDeposits.filter(d => d.type === 'return').reduce((s, i) => s + i.amount, 0);
      const netAll = totalDepAll - totalRetAll;
      if (amount > netAll) {
        triggerNotification(`আমানত ফেরত দেওয়া যাবে না! সদস্যের সম্পূর্ণ মোট স্থিতি ${formatBengaliCurrency(netAll)}।`, 'error');
        return;
      }
    }

    onAddDeposit({
      memberId: selectedMemberId,
      type: depType,
      amount,
      date: depDate,
      period: depPeriod,
      note: depNote.trim() || (depType === 'deposit' ? 'আমানত সংগ্রহ' : 'আমানত ফেরত প্রদান')
    });

    // Reset fields
    setDepAmount('');
    setDepNote('');
    setIsPostingModalOpen(false);
    triggerNotification(depType === 'deposit' ? 'আমানত আদায় সফলভাবে পোস্টিং হয়েছে!' : 'আমানত ফেরত সফলভাবে পোস্টিং হয়েছে!', 'success');
  };

  const triggerNotification = (message: string, type: 'success' | 'error') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 4000);
  };

  const getInitials = (name: string) => {
    const parts = name.trim().split(' ');
    const meaningfulPart = parts[parts.length - 1] || parts[0] || 'ম';
    return meaningfulPart.substring(0, 2);
  };

  const renderAvatar = (member: Member, sizeClass = "h-14 w-14 font-bold text-lg") => {
    const isGradient = !member.avatarUrl || member.avatarUrl.startsWith('g-');
    const gradId = member.avatarUrl || 'g-navy';
    const preset = PRESET_GRADIENTS.find(p => p.id === gradId) || PRESET_GRADIENTS[0];

    if (isGradient) {
      return (
        <div className={`rounded-xl flex items-center justify-center shrink-0 shadow-inner bg-gradient-to-br ${preset.class} ${sizeClass}`}>
          {getInitials(member.name)}
        </div>
      );
    } else {
      return (
        <img 
          src={member.avatarUrl} 
          alt={member.name}
          referrerPolicy="no-referrer"
          className={`rounded-xl object-cover shrink-0 border border-[#C6933A]/50 shadow-md ${sizeClass}`}
        />
      );
    }
  };

  // Format YYYY-MM-DD to DD/MM/YYYY in Bangla digits for passbook clarity
  const formatPassbookDate = (dateStr: string) => {
    if (!dateStr) return '—';
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      return `${toBanglaNumber(parts[2])}/${toBanglaNumber(parts[1])}/${toBanglaNumber(parts[0])}`;
    }
    return toBanglaNumber(dateStr);
  };

  const formatPassbookAmount = (amount: number) => {
    if (!amount || amount <= 0) return '–';
    return formatBengaliCurrency(amount);
  };

  const openExportPermission = (format: 'png' | 'pdf') => {
    setPendingProfitChoice(showProfitAndDueInPassbook);
    setExportPermissionModal({ format });
  };

  const handleNativePrintPassbook = (includeProfitAndDue: boolean = showProfitAndDueInPassbook) => {
    setShowProfitAndDueInPassbook(includeProfitAndDue);
    setExportPermissionModal(null);
    setIsStatementPreviewOpen(false);
    setTimeout(() => {
      window.print();
    }, 160);
  };

  const handleConfirmExportWithPermission = async (targetFormat: 'png' | 'pdf') => {
    if (!selectedMember) return;
    const includeProfitAndDue = pendingProfitChoice;
    setShowProfitAndDueInPassbook(includeProfitAndDue);

    if (targetFormat === 'pdf') {
      handleNativePrintPassbook(includeProfitAndDue);
      return;
    }

    setIsExportingImage(true);
    try {
      // Wait for React DOM paint so the updated "লভ্যাংশ ও বকেয়া" choice reflects in the A4 capture
      await new Promise((resolve) => setTimeout(resolve, 160));
      const suffix = includeProfitAndDue ? '' : '_গোপন';
      await downloadElementAsImage(
        'member-passbook-sheet',
        `সদস্য_পাসবই_A4_${selectedMember.name}${suffix}`,
        { width: 794, minHeight: 1123 }
      );
      setExportPermissionModal(null);
      triggerNotification('উচ্চ রেজোলিউশনের পাসবই ছবি (PNG) সফলভাবে ডাউনলোড হয়েছে!', 'success');
    } catch (err) {
      console.error(err);
      triggerNotification('ছবি ডাউনলোড করতে সমস্যা হয়েছে।', 'error');
    } finally {
      setIsExportingImage(false);
    }
  };

  // Full Screen Member Profile Passbook Sheet layout (Always rendered on A4 Portrait Page 794x1123px)
  const renderProfileFullScreen = () => {
    if (!selectedMember) return null;

    const now = new Date();
    const printDateStr = `${toBanglaNumber(String(now.getDate()).padStart(2, '0'))}/${toBanglaNumber(String(now.getMonth() + 1).padStart(2, '0'))}/${toBanglaNumber(now.getFullYear())} ইং`;
    const netClaimValue = memberBalanceAll + roundedProfit - memberOutstandingLoan;

    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        className="space-y-5"
      >
        {/* Top Control Toolbar (Non-Print) */}
        <div className="print-hide flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-3.5 sm:p-4 rounded-2xl border border-[#E2E7F0] shadow-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                setViewMode('split');
                setIsEditingProfile(false);
              }}
              className="py-2 px-3 bg-[#F7F5EE] hover:bg-[#EFECE1] text-[#0F213E] rounded-xl border border-[#CBD5E1] transition cursor-pointer flex items-center gap-1.5 text-xs font-extrabold shrink-0"
            >
              <ArrowLeft className="h-4 w-4 text-[#C6933A]" />
              <span>তালিকায় ফিরুন</span>
            </button>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-[#0F213E] flex items-center gap-1.5 truncate">
                <Award className="h-4.5 w-4.5 text-[#C6933A] shrink-0" />
                <span className="truncate">সদস্য পাসবই ও প্রোফাইল</span>
              </h2>
              <p className="text-[11px] text-slate-500 font-sans truncate">
                আইডি: {toBanglaNumber(selectedMember.id)} · {selectedMember.name}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setIsPostingModalOpen(true)}
                className="py-2 px-3 rounded-xl text-xs font-extrabold bg-[#C6933A] hover:bg-[#B3812D] text-[#0F213E] transition cursor-pointer flex items-center gap-1.5 shadow-xs active:scale-95 shrink-0"
              >
                <PlusCircle className="h-4 w-4" />
                <span>লেনদেন পোস্টিং</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsCardPreviewOpen(true)}
              className="py-2 px-3 rounded-xl text-xs font-bold bg-[#F7F5EE] hover:bg-[#EFECE1] text-[#0F213E] border border-[#CBD5E1] transition cursor-pointer flex items-center gap-1.5 shrink-0"
            >
              <CreditCard className="h-4 w-4 text-[#C6933A]" />
              <span>আইডি কার্ড</span>
            </button>

            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => (isEditingProfile ? setIsEditingProfile(false) : handleStartEditProfile())}
                  className="py-2 px-3 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-[#0F213E] transition cursor-pointer flex items-center gap-1.5 shrink-0"
                >
                  <Edit className="h-3.5 w-3.5" />
                  <span>{isEditingProfile ? 'সম্পাদনা বন্ধ' : 'তথ্য সংশোধন'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsDeleteConfirmOpen(true)}
                  className="py-2 px-2.5 rounded-xl text-xs font-bold bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 transition cursor-pointer flex items-center gap-1 shrink-0"
                  title="সদস্য মুছে ফেলুন"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">মুছুন</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => openExportPermission('png')}
              className="py-2 px-3 rounded-xl text-xs font-bold bg-[#0F213E] hover:bg-[#1A3561] text-white transition cursor-pointer flex items-center gap-1.5 shadow-xs shrink-0"
            >
              <ImageIcon className="h-4 w-4 text-[#D8A24A]" />
              <span>ছবি (PNG)</span>
            </button>

            <button
              type="button"
              onClick={() => openExportPermission('pdf')}
              className="py-2 px-3 rounded-xl text-xs font-bold bg-[#162C4E] hover:bg-[#0F213E] text-[#D8A24A] border border-[#C6933A]/40 transition cursor-pointer flex items-center gap-1.5 shadow-xs shrink-0"
              title="নেটিভ প্রিন্ট ও ভেক্টর PDF (A4 পোর্ট্রেট)"
            >
              <Printer className="h-4 w-4" />
              <span>নেটিভ প্রিন্ট / PDF</span>
            </button>
          </div>
        </div>

        {/* Inline Profile Editor Block (Admin Only) */}
        {isAdmin && isEditingProfile && (
          <div className="print-hide bg-white rounded-2xl border-2 border-[#C6933A]/50 p-4 sm:p-5 shadow-sm space-y-4 max-w-5xl mx-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-xs sm:text-sm font-extrabold text-[#0F213E] flex items-center gap-1.5">
                <User className="h-4 w-4 text-[#C6933A]" />
                সদস্যের ব্যক্তিগত তথ্য হালনাগাদ
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveProfile}
                  className="text-xs bg-[#0F213E] hover:bg-[#1A3561] px-3 py-1.5 text-white font-bold rounded-lg transition cursor-pointer flex items-center gap-1"
                >
                  <Check className="h-3.5 w-3.5 text-[#D8A24A]" /> সংরক্ষণ
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingProfile(false)}
                  className="text-xs bg-slate-100 hover:bg-slate-200 px-3 py-1.5 text-slate-700 font-bold rounded-lg transition cursor-pointer"
                >
                  বাতিল
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="font-bold text-slate-600 block mb-1">সদস্যের নাম *</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0F213E] bg-white font-semibold"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">মোবাইল নম্বর *</label>
                <input
                  type="tel"
                  value={editMobile}
                  onChange={(e) => setEditMobile(e.target.value)}
                  className="w-full font-sans px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0F213E] bg-white font-semibold"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">ঠিকানা / গ্রাম</label>
                <input
                  type="text"
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0F213E] bg-white font-semibold"
                />
              </div>
            </div>
          </div>
        )}

        {/* Member Deposit Baseline (Dec 2024 = 60,500) & Ongoing Monthly (500/mo) Advance/Due Breakdown */}
        <div className="print-hide bg-white rounded-2xl border border-[#CBD5E1] shadow-xs overflow-hidden">
          <div className="bg-[#0F213E] text-white px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-start sm:items-center gap-2.5">
              <div className="p-2 rounded-xl bg-[#1A3561] border border-[#C6933A]/40 shrink-0">
                <Coins className="h-4 w-4 text-[#D8A24A]" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-extrabold text-white">
                  মাসিক আমানত ও অগ্রিম/বকেয়া হিসাব ({depositDueStatus.currentMonthLabel} পর্যন্ত)
                </h3>
                <p className="text-[11px] text-slate-300 font-sans">
                  ২০২৪ ডিসেম্বর পর্যন্ত নির্ধারিত বেইজ ৳৬০,৫০০ + চলমান প্রতি মাসে ৳৫০০ করে হিসাব
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
              {depositDueStatus.dueAmount > 0 ? (
                <>
                  <span className="px-3 py-1 rounded-lg bg-red-500/20 border border-red-400/40 text-red-200 text-xs font-extrabold tabular-nums">
                    {depositDueStatus.monthStatusBadge} ({formatBengaliCurrency(depositDueStatus.dueAmount)})
                  </span>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setPostingCategory('deposit');
                        setDepType('deposit');
                        setDepPeriod('since_12_march');
                        setDepAmount(String(depositDueStatus.dueAmount));
                        setDepNote(`বকেয়া মাসিক আমানত পরিশোধ (${depositDueStatus.monthStatusBadge})`);
                        setIsPostingModalOpen(true);
                      }}
                      className="px-3 py-1 rounded-lg bg-[#C6933A] hover:bg-[#B3812D] text-[#0F213E] text-xs font-extrabold transition cursor-pointer flex items-center gap-1 shadow-xs"
                    >
                      <PlusCircle className="h-3.5 w-3.5" />
                      <span>বকেয়া জমা করুন</span>
                    </button>
                  )}
                </>
              ) : depositDueStatus.advanceAmount > 0 ? (
                <span className="px-3 py-1 rounded-lg bg-emerald-500/25 border border-emerald-400/50 text-emerald-200 text-xs font-extrabold tabular-nums">
                  {depositDueStatus.monthStatusBadge} ({formatBengaliCurrency(depositDueStatus.advanceAmount)})
                </span>
              ) : (
                <span className="px-3 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-extrabold">
                  হালনাগাদ · ০ মাস বকেয়া
                </span>
              )}
            </div>
          </div>

          <div className="p-3.5 sm:p-4 space-y-3">
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
              <div className="rounded-xl border border-slate-200 bg-[#F7F5EE]/70 p-3">
                <span className="text-[10.5px] font-bold text-slate-500 block">২০২৪ ডিসে. পর্যন্ত বেইজ</span>
                <span className="text-sm sm:text-base font-black text-[#0F213E] font-sans tabular-nums block mt-0.5">
                  {formatBengaliCurrency(depositDueStatus.baseTarget)}
                </span>
                <span className="text-[10px] text-slate-500 block mt-0.5 font-sans">
                  {depositDueStatus.baseDue > 0
                    ? `জমা ${formatBengaliCurrency(depositDueStatus.baseCovered)} · ঘাটতি ${formatBengaliCurrency(depositDueStatus.baseDue)}`
                    : 'বেইজ ৳৬০,৫০০ পূর্ণ জমা আছে'}
                </span>
              </div>

              <div className="rounded-xl border border-slate-200 bg-[#F7F5EE]/70 p-3">
                <span className="text-[10.5px] font-bold text-slate-500 block">
                  চলমান ({toBanglaNumber(depositDueStatus.ongoingMonths)} মাস × ৳৫০০)
                </span>
                <span className="text-sm sm:text-base font-black text-[#0F213E] font-sans tabular-nums block mt-0.5">
                  {formatBengaliCurrency(depositDueStatus.ongoingExpected)}
                </span>
                <span className="text-[10px] text-slate-500 block mt-0.5 font-sans">
                  জানু ২০২৫ – {depositDueStatus.currentMonthLabel}
                </span>
              </div>

              <div className="rounded-xl border border-[#C6933A]/40 bg-[#FDF8EC] p-3">
                <span className="text-[10.5px] font-bold text-[#8C6219] block">এ পর্যন্ত মোট নির্ধারিত</span>
                <span className="text-sm sm:text-base font-black text-[#9A6E1C] font-sans tabular-nums block mt-0.5">
                  {formatBengaliCurrency(depositDueStatus.totalExpectedTillNow)}
                </span>
                <span className="text-[10px] text-[#8C6219]/80 block mt-0.5 font-sans">
                  বেইজ + চলমান ({toBanglaNumber(depositDueStatus.ongoingMonths)} মাস)
                </span>
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                <span className="text-[10.5px] font-bold text-emerald-700 block">মোট জমাকৃত আমানত</span>
                <span className="text-sm sm:text-base font-black text-emerald-800 font-sans tabular-nums block mt-0.5">
                  {formatBengaliCurrency(memberBalanceAll)}
                </span>
                <span className="text-[10px] text-emerald-700/80 block mt-0.5 font-sans">
                  বেইজের পর {toBanglaNumber(depositDueStatus.paidOngoingMonths)} মাসের (৳{toBanglaNumber(depositDueStatus.paidAfterBase)}) জমা
                </span>
              </div>

              <div
                className={`col-span-2 lg:col-span-1 rounded-xl border-2 p-3 ${
                  depositDueStatus.dueAmount > 0
                    ? 'border-red-300 bg-red-50/90'
                    : 'border-emerald-300 bg-emerald-50/90'
                }`}
              >
                <span
                  className={`text-[10.5px] font-bold block ${
                    depositDueStatus.dueAmount > 0 ? 'text-red-700' : 'text-emerald-700'
                  }`}
                >
                  {depositDueStatus.dueAmount > 0
                    ? 'বকেয়া মাস ও টাকার পরিমাণ'
                    : depositDueStatus.advanceAmount > 0
                    ? 'অগ্রিম মাস ও টাকার পরিমাণ'
                    : 'মাসিক আমানত স্ট্যাটাস'}
                </span>
                <span
                  className={`text-sm sm:text-base font-black font-sans tabular-nums block mt-0.5 ${
                    depositDueStatus.dueAmount > 0 ? 'text-red-700' : 'text-emerald-800'
                  }`}
                >
                  {depositDueStatus.monthStatusBadge}
                </span>
                <span
                  className={`text-[11px] font-extrabold block mt-0.5 font-sans tabular-nums ${
                    depositDueStatus.dueAmount > 0 ? 'text-red-600' : 'text-emerald-700'
                  }`}
                >
                  {depositDueStatus.dueAmount > 0
                    ? `প্রদেয় বকেয়া: ${formatBengaliCurrency(depositDueStatus.dueAmount)} (৳৫০০/মাস)`
                    : depositDueStatus.advanceAmount > 0
                    ? `অগ্রিম জমা: ${formatBengaliCurrency(depositDueStatus.advanceAmount)} (৳৫০০/মাস)`
                    : 'মোট ৳০ বকেয়া · সম্পূর্ণ হালনাগাদ'}
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10.5px] font-bold text-slate-600">
                <span>নির্ধারিত আমানত আদায়ের হার</span>
                <span className="font-sans tabular-nums text-[#0F213E]">
                  {toBanglaNumber(depositDueStatus.coveragePercent)}% ({formatBengaliCurrency(memberBalanceAll)} / {formatBengaliCurrency(depositDueStatus.totalExpectedTillNow)})
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden border border-slate-200">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    depositDueStatus.dueAmount > 0 ? 'bg-[#C6933A]' : 'bg-emerald-600'
                  }`}
                  style={{ width: `${depositDueStatus.coveragePercent}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* A4 Page Presentation Stage (Always A4 Portrait 210mm x 297mm / 794px x 1123px with 12mm safe margin) */}
        <div
          ref={passbookStageRef}
          className="a4-stage-backdrop bg-[#EAEEF5]/70 border border-[#D4DCE8] rounded-2xl p-2 sm:p-5 space-y-3"
        >
          {/* A4 Stage Quick Controls */}
          <div className="print-hide flex flex-wrap items-center justify-between gap-2 max-w-[794px] mx-auto text-xs">
            <span className="text-[11px] font-bold text-[#0C2B57] flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5 text-[#C6933A]" />
              <span>A4 পৃষ্ঠা ফরম্যাট (২১০ × ২৯৭ মি.মি.)</span>
            </span>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowProfitAndDueInPassbook((prev) => !prev)}
                className={`py-1.5 px-3 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap ${
                  showProfitAndDueInPassbook
                    ? 'bg-white border-[#CBD5E1] text-[#0C2B57] hover:bg-slate-50'
                    : 'bg-[#0F213E] border-[#0F213E] text-[#F2C97D]'
                }`}
              >
                {showProfitAndDueInPassbook ? (
                  <>
                    <Eye className="h-3.5 w-3.5 text-[#C6933A]" />
                    <span>লভ্যাংশ ও বকেয়া: দেখানো হচ্ছে</span>
                  </>
                ) : (
                  <>
                    <EyeOff className="h-3.5 w-3.5 text-[#D8A24A]" />
                    <span>লভ্যাংশ ও বকেয়া: হাইড করা</span>
                  </>
                )}
              </button>

              {a4StageWidth < 810 && (
                <button
                  type="button"
                  onClick={() => setA4FitToScreen((prev) => !prev)}
                  className="py-1.5 px-3 rounded-lg bg-white border border-[#CBD5E1] text-[#0C2B57] text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  {a4FitToScreen ? (
                    <>
                      <Maximize2 className="h-3.5 w-3.5 text-[#C6933A]" />
                      <span>পূর্ণ সাইজ (১০০%)</span>
                    </>
                  ) : (
                    <>
                      <Minimize2 className="h-3.5 w-3.5 text-[#C6933A]" />
                      <span>স্ক্রিন ফিট A4</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Horizontal scroll container when user zooms to 100% on narrow screens */}
          <div className={`a4-stage-scroll ${a4Scale < 1 ? 'overflow-hidden flex justify-center' : 'overflow-x-auto pb-1'}`}>
            <div
              style={{
                width: a4Scale < 1 ? `${Math.round(794 * a4Scale)}px` : '794px',
                height: a4Scale < 1 ? `${Math.ceil(a4SheetHeight * a4Scale)}px` : 'auto'
              }}
              className="a4-stage-outer mx-auto relative shrink-0"
            >
              <div
                className="a4-scale-wrapper"
                style={
                  a4Scale < 1
                    ? { transform: `scale(${a4Scale})`, transformOrigin: 'top left', width: '794px' }
                    : { width: '794px' }
                }
              >
                {/* Authentic A4 Portrait Passbook Sheet (794px × 1123px) with 18mm outer white safe print margin */}
                <div
                  id="member-passbook-sheet"
                  ref={a4SheetRef}
                  className="w-[794px] min-h-[1123px] p-[18mm] box-border bg-white shadow-[0_12px_36px_rgba(12,43,87,0.12)] flex flex-col"
                >
                  <div className="passbook-outer-frame w-full min-h-[252mm] h-auto box-border border-[2.5px] border-[#0C2B57] rounded-[20px] p-[5px] bg-white flex flex-col flex-1">
                    <div className="passbook-inner-frame flex-1 box-border border-[1.5px] border-[#0C2B57] rounded-[15px] px-6 py-5 relative overflow-visible bg-white flex flex-col justify-between">
                      {/* Subtle Centered Watermark Emblem */}
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.06] overflow-hidden rounded-[16px]">
                        <img
                          src={shmLogo}
                          alt=""
                          aria-hidden="true"
                          referrerPolicy="no-referrer"
                          className="w-72 h-72 object-contain"
                        />
                      </div>

                      {/* Top & Body Content of A4 Sheet */}
                      <div className="relative z-10">
                        {/* Passbook Official Header: Left Logo + Symmetrical Centered Title + Pill */}
                        <div className="flex flex-row items-center justify-between gap-3 border-b border-slate-200 pb-4">
                          {/* Left Circular Org Logo */}
                          <div className="flex items-center justify-center shrink-0">
                            <div className="h-14 w-14 rounded-full border border-slate-200 p-1 bg-white shadow-xs flex items-center justify-center">
                              <img
                                src={shmLogo}
                                alt="সংগঠনের লোগো"
                                referrerPolicy="no-referrer"
                                className="h-full w-full rounded-full object-contain"
                              />
                            </div>
                          </div>

                          {/* Dead-Center Organization Name & Passbook Subtitle Pill */}
                          <div className="text-center flex-1 space-y-1">
                            <h1 className="text-[21px] font-bold text-[#0C2B57] leading-[1.4]">
                              অধ্যক্ষ ছৈয়দ শামশুল হুদা(রা:) স্মৃতি সংসদ
                            </h1>
                            <p className="text-xs text-slate-500 font-semibold leading-[1.5]">
                              সোনারগাঁও, ধামাইর হাট, রাঙ্গুনিয়া, চট্টগ্রাম।
                            </p>
                            <div className="pt-1">
                              <span className="inline-block rounded-full border border-slate-200 bg-[#F8FAFC] px-4 py-1.5 text-xs font-bold text-[#0C2B57] shadow-sm leading-[1.5]">
                                সদস্যের সঞ্চয়, লভ্যাংশ ও এককালীন ঋণের পাসবই বিবরণী
                              </span>
                            </div>
                          </div>

                          {/* Right Empty Balance Spacer for Perfect Symmetrical Centering */}
                          <div className="w-14 shrink-0" aria-hidden="true" />
                        </div>

                        {/* Clean 2-Pair (4-Column) Metadata Grid — fixed CSS Grid tracks (18/32/19/31%) so html2canvas & print never collapse */}
                        <div className="mt-4 border border-[#D8E1EC] rounded-xl overflow-visible bg-white/95">
                          <div className="passbook-info-grid w-full text-xs">
                            <div
                              className="passbook-info-row passbook-info-row-first border-b border-[#E5ECF4]"
                              style={{ display: 'grid', gridTemplateColumns: '18% 32% 19% 31%', width: '100%' }}
                            >
                              <div className="passbook-meta-cell passbook-meta-col-1 text-slate-500 font-medium border-r border-[#E5ECF4]">
                                সদস্যের নাম:
                              </div>
                              <div className="passbook-meta-cell passbook-meta-col-2 passbook-meta-value font-bold text-slate-900 font-sans border-r border-[#E5ECF4]">
                                {selectedMember.name}
                              </div>
                              <div className="passbook-meta-cell passbook-meta-col-3 text-slate-500 font-medium border-r border-[#E5ECF4]">
                                ঠিকানা / সমিতি:
                              </div>
                              <div className="passbook-meta-cell passbook-meta-col-4 passbook-meta-value font-bold text-slate-900 font-sans">
                                {selectedMember.address}
                              </div>
                            </div>

                            <div
                              className="passbook-info-row border-b border-[#E5ECF4]"
                              style={{ display: 'grid', gridTemplateColumns: '18% 32% 19% 31%', width: '100%' }}
                            >
                              <div className="passbook-meta-cell passbook-meta-col-1 text-slate-500 font-medium border-r border-[#E5ECF4]">
                                সদস্য নম্বর:
                              </div>
                              <div className="passbook-meta-cell passbook-meta-col-2 passbook-meta-value font-bold text-[#0C2B57] font-sans border-r border-[#E5ECF4]">
                                {toBanglaNumber(selectedMember.id)}
                              </div>
                              <div className="passbook-meta-cell passbook-meta-col-3 text-slate-500 font-medium border-r border-[#E5ECF4]">
                                মুদ্রণ তারিখ:
                              </div>
                              <div className="passbook-meta-cell passbook-meta-col-4 passbook-meta-value font-bold text-[#0C2B57] font-sans">
                                {printDateStr}
                              </div>
                            </div>

                            <div
                              className="passbook-info-row border-b border-[#E5ECF4]"
                              style={{ display: 'grid', gridTemplateColumns: '18% 32% 19% 31%', width: '100%' }}
                            >
                              <div className="passbook-meta-cell passbook-meta-col-1 text-slate-500 font-medium border-r border-[#E5ECF4]">
                                হিসাব নম্বর:
                              </div>
                              <div className="passbook-meta-cell passbook-meta-col-2 passbook-meta-value font-bold text-[#0C2B57] font-sans border-r border-[#E5ECF4]">
                                {getDigitalIdForMember(selectedMember)}
                              </div>
                              <div className="passbook-meta-cell passbook-meta-col-3 text-slate-500 font-medium border-r border-[#E5ECF4]">
                                নিট সঞ্চয় স্থিতি:
                              </div>
                              <div className="passbook-meta-cell passbook-meta-col-4 passbook-meta-value font-bold text-[#0C2B57] font-sans tabular-nums">
                                {formatBengaliCurrency(memberBalanceAll)}
                              </div>
                            </div>

                            <div
                              className="passbook-info-row"
                              style={{ display: 'grid', gridTemplateColumns: '18% 32% 19% 31%', width: '100%' }}
                            >
                              <div className="passbook-meta-cell passbook-meta-col-1 text-slate-500 font-medium border-r border-[#E5ECF4]">
                                মোবাইল নম্বর:
                              </div>
                              <div className="passbook-meta-cell passbook-meta-col-2 passbook-meta-value font-bold text-slate-900 font-sans border-r border-[#E5ECF4]">
                                {toBanglaNumber(selectedMember.mobile)}
                              </div>
                              {showProfitAndDueInPassbook ? (
                                <>
                                  <div className="passbook-meta-cell passbook-meta-col-3 text-slate-500 font-medium border-r border-[#E5ECF4]">
                                    লভ্যাংশ ও বকেয়া:
                                  </div>
                                  <div className="passbook-meta-cell passbook-meta-col-4 passbook-meta-value font-bold text-[#0C2B57] font-sans tabular-nums">
                                    লভ্যাংশ {formatBengaliCurrency(roundedProfit)}
                                    {memberOutstandingLoan > 0 ? ` / ঋণ ${formatBengaliCurrency(memberOutstandingLoan)}` : ''}
                                  </div>
                                </>
                              ) : (
                                <>
                                  <div className="passbook-meta-cell passbook-meta-col-3 text-slate-500 font-medium border-r border-[#E5ECF4]">
                                    নিবন্ধন তারিখ:
                                  </div>
                                  <div className="passbook-meta-cell passbook-meta-col-4 passbook-meta-value font-bold text-[#0C2B57] font-sans">
                                    {formatPassbookDate(selectedMember.createdAt)}
                                  </div>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Monthly Deposit, Due & Advance Summary (Placed directly after Member Info section inside A4 Passbook) */}
                        <div className="mt-3 rounded-xl border border-[#0C2B57] overflow-hidden bg-white">
                          <div className="bg-[#0C2B57] text-white px-3 py-1.5 flex items-center justify-between gap-2 text-[10.5px]">
                            <span className="font-bold tracking-wide leading-[1.4]">
                              মাসিক আমানত ও অগ্রিম/বকেয়া হিসাব ({depositDueStatus.currentMonthLabel} পর্যন্ত)
                            </span>
                            <span className="text-[#F2C97D] font-semibold text-[10px] whitespace-nowrap leading-[1.4]">
                              বেইজ: ডিসে. ২০২৪ + ৳৫০০/মাস · আদায় {toBanglaNumber(depositDueStatus.coveragePercent)}%
                            </span>
                          </div>
                          <table className="passbook-due-table w-full border-collapse table-fixed text-[10px]">
                            <colgroup>
                              <col style={{ width: '16%' }} />
                              <col style={{ width: '17%' }} />
                              <col style={{ width: '16.5%' }} />
                              <col style={{ width: '16.5%' }} />
                              <col style={{ width: '17%' }} />
                              <col style={{ width: '17%' }} />
                            </colgroup>
                            <thead>
                              <tr className="bg-[#EDF3FA] text-[#0C2B57] font-bold border-b border-[#D8E1EC]">
                                <th className="py-1.5 px-1.5 border-r border-[#D8E1EC] text-center whitespace-nowrap leading-[1.45]">২০২৪ ডিসে. বেইজ</th>
                                <th className="py-1.5 px-1.5 border-r border-[#D8E1EC] text-center whitespace-nowrap leading-[1.45]">
                                  চলমান ({toBanglaNumber(depositDueStatus.ongoingMonths)} × ৳৫০০)
                                </th>
                                <th className="py-1.5 px-1.5 border-r border-[#D8E1EC] text-center whitespace-nowrap leading-[1.45]">মোট নির্ধারিত</th>
                                <th className="py-1.5 px-1.5 border-r border-[#D8E1EC] text-center whitespace-nowrap leading-[1.45]">মোট জমাকৃত</th>
                                <th className="py-1.5 px-1.5 border-r border-[#D8E1EC] text-center whitespace-nowrap leading-[1.45]">বকেয়া (মাস ও টাকা)</th>
                                <th className="py-1.5 px-1.5 text-center whitespace-nowrap leading-[1.45]">অগ্রিম (মাস ও টাকা)</th>
                              </tr>
                            </thead>
                            <tbody>
                              <tr className="bg-white font-sans font-bold text-[#0C2B57]">
                                <td className="py-1.5 px-1.5 border-r border-[#E5ECF4] text-center tabular-nums whitespace-nowrap leading-[1.5]">
                                  {formatBengaliCurrency(depositDueStatus.baseTarget)}
                                </td>
                                <td className="py-1.5 px-1.5 border-r border-[#E5ECF4] text-center tabular-nums whitespace-nowrap leading-[1.5]">
                                  {formatBengaliCurrency(depositDueStatus.ongoingExpected)}
                                </td>
                                <td className="py-1.5 px-1.5 border-r border-[#E5ECF4] text-center tabular-nums whitespace-nowrap text-[#0C2B57] font-extrabold leading-[1.5]">
                                  {formatBengaliCurrency(depositDueStatus.totalExpectedTillNow)}
                                </td>
                                <td className="py-1.5 px-1.5 border-r border-[#E5ECF4] text-center tabular-nums whitespace-nowrap text-emerald-800 font-extrabold leading-[1.5]">
                                  {formatBengaliCurrency(memberBalanceAll)}
                                </td>
                                <td
                                  className={`py-1.5 px-1.5 border-r border-[#E5ECF4] text-center tabular-nums whitespace-nowrap font-extrabold leading-[1.5] ${
                                    depositDueStatus.dueAmount > 0 ? 'text-red-700 bg-red-50/50' : 'text-slate-400'
                                  }`}
                                >
                                  {depositDueStatus.dueAmount > 0
                                    ? `${
                                        depositDueStatus.dueRemainder === 0
                                          ? `${toBanglaNumber(depositDueStatus.dueWholeMonths)} মাস`
                                          : `${toBanglaNumber(depositDueStatus.dueMonthsEquivalent)} মাস`
                                      } · ${formatBengaliCurrency(depositDueStatus.dueAmount)}`
                                    : '০ মাস · –'}
                                </td>
                                <td
                                  className={`py-1.5 px-1.5 text-center tabular-nums whitespace-nowrap font-extrabold leading-[1.5] ${
                                    depositDueStatus.advanceAmount > 0 ? 'text-emerald-700 bg-emerald-50/50' : 'text-slate-400'
                                  }`}
                                >
                                  {depositDueStatus.advanceAmount > 0
                                    ? `${
                                        depositDueStatus.advanceRemainder === 0
                                          ? `${toBanglaNumber(depositDueStatus.advanceWholeMonths)} মাস`
                                          : `${toBanglaNumber(depositDueStatus.advanceMonthsEquivalent)} মাস`
                                      } · ${formatBengaliCurrency(depositDueStatus.advanceAmount)}`
                                    : '–'}
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </div>

                        {/* Clean 6-Column Rounded Navy Passbook Table */}
                        <div className="mt-3 overflow-visible rounded-xl border border-[#0C2B57]">
                          <table className="w-full border-collapse text-[11px]">
                            <thead>
                              <tr className="bg-[#0C2B57] text-white text-[11px] font-bold">
                                <th className="py-2 px-2.5 border-r border-white/15 text-center whitespace-nowrap leading-[1.5]">তারিখ</th>
                                <th className="py-2 px-2.5 border-r border-white/15 text-right whitespace-nowrap leading-[1.5]">এককালীন ঋণ প্রদান</th>
                                <th className="py-2 px-2.5 border-r border-white/15 text-right whitespace-nowrap leading-[1.5]">ঋণ ফেরত</th>
                                <th className="py-2 px-2.5 border-r border-white/15 text-right whitespace-nowrap leading-[1.5]">সঞ্চয় জমা</th>
                                <th className="py-2 px-2.5 border-r border-white/15 text-right whitespace-nowrap leading-[1.5]">সঞ্চয় ফেরত</th>
                                <th className="py-2 px-2.5 text-right whitespace-nowrap leading-[1.5]">ব্যালেন্স</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#D6E1EE] text-[#0C2B57] font-sans">
                              {unifiedPassbookRows.length === 0 ? (
                                <tr>
                                  <td colSpan={6} className="py-10 text-center text-slate-400 italic text-xs bg-white leading-[1.6]">
                                    নির্বাচিত সময়কালে এই সদস্যের কোনো সঞ্চয় বা এককালীন ঋণের লেনদেন পাওয়া যায়নি।
                                  </td>
                                </tr>
                              ) : (
                                unifiedPassbookRows.map((row, index) => (
                                  <tr
                                    key={row.id}
                                    className={index % 2 === 1 ? 'bg-[#EDF3FA]' : 'bg-white'}
                                  >
                                    <td className="py-1.5 px-2.5 border-r border-[#D6E1EE] text-center whitespace-nowrap font-semibold text-slate-800 leading-[1.5]">
                                      {formatPassbookDate(row.date)}
                                    </td>
                                    <td className="py-1.5 px-2.5 border-r border-[#D6E1EE] text-right font-semibold tabular-nums whitespace-nowrap leading-[1.5]">
                                      {formatPassbookAmount(row.loanAmt)}
                                    </td>
                                    <td className="py-1.5 px-2.5 border-r border-[#D6E1EE] text-right font-semibold tabular-nums whitespace-nowrap leading-[1.5]">
                                      {formatPassbookAmount(row.loanRecAmt)}
                                    </td>
                                    <td className="py-1.5 px-2.5 border-r border-[#D6E1EE] text-right font-semibold tabular-nums whitespace-nowrap leading-[1.5]">
                                      {formatPassbookAmount(row.depositAmt)}
                                    </td>
                                    <td className="py-1.5 px-2.5 border-r border-[#D6E1EE] text-right font-semibold tabular-nums whitespace-nowrap leading-[1.5]">
                                      {formatPassbookAmount(row.returnAmt)}
                                    </td>
                                    <td className="py-1.5 px-2.5 text-right font-extrabold tabular-nums whitespace-nowrap leading-[1.5]">
                                      {formatBengaliCurrency(row.balance)}
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                            <tfoot>
                              <tr className="bg-[#0C2B57] text-white font-bold text-[11px]">
                                <td className="py-2 px-2.5 text-center border-r border-white/15 leading-[1.5]">
                                  সর্বমোট
                                </td>
                                <td className="py-2 px-2.5 text-right border-r border-white/15 tabular-nums whitespace-nowrap leading-[1.5]">
                                  {formatPassbookAmount(periodLoanDisbursed)}
                                </td>
                                <td className="py-2 px-2.5 text-right border-r border-white/15 tabular-nums whitespace-nowrap leading-[1.5]">
                                  {formatPassbookAmount(periodLoanRecovered)}
                                </td>
                                <td className="py-2 px-2.5 text-right border-r border-white/15 tabular-nums whitespace-nowrap leading-[1.5]">
                                  {formatPassbookAmount(memberTotalDeposited)}
                                </td>
                                <td className="py-2 px-2.5 text-right border-r border-white/15 tabular-nums whitespace-nowrap leading-[1.5]">
                                  {formatPassbookAmount(memberTotalReturned)}
                                </td>
                                <td className="py-2 px-2.5 text-right tabular-nums whitespace-nowrap leading-[1.5]">
                                  {formatBengaliCurrency(memberBalance)}
                                </td>
                              </tr>
                            </tfoot>
                          </table>
                        </div>
                      </div>

                      {/* Dashed Divider & 2-Column Official Signature Footer Anchored at Bottom of A4 Sheet */}
                      <div className="relative z-10 border-t border-dashed border-slate-300 mt-8 pt-8 grid grid-cols-2 gap-6 text-center text-[11px] font-bold text-slate-600 leading-[1.6]">
                        <div>
                          <div className="w-44 mx-auto border-t border-slate-400 pt-1.5 leading-[1.6]">
                            হিসাবরক্ষক / কোষাধ্যক্ষের স্বাক্ষর
                          </div>
                        </div>
                        <div>
                          <div className="w-44 mx-auto border-t border-slate-400 pt-1.5 leading-[1.6]">
                            সভাপতি / সম্পাদকের স্বাক্ষর
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Print-Hidden Companion Panel: 4-Card Summary + Member Photo + Detailed Notes & Quick Edit */}
        <div className="print-hide max-w-5xl mx-auto space-y-4">
          {/* 4-Card Financial Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl border border-[#CBD5E1] bg-white p-3.5 text-center shadow-2xs">
              <span className="text-[10.5px] text-slate-500 font-bold block">নিট সঞ্চয় স্থিতি</span>
              <span className="text-sm sm:text-base font-black text-[#0F213E] font-sans tabular-nums block mt-1">
                {formatBengaliCurrency(memberBalanceAll)}
              </span>
            </div>
            <div className="rounded-xl border border-[#C6933A]/40 bg-[#FDF8EC] p-3.5 text-center shadow-2xs">
              <span className="text-[10.5px] text-[#8C6219] font-bold block">আনুপাতিক লভ্যাংশ</span>
              <span className="text-sm sm:text-base font-black text-[#9A6E1C] font-sans tabular-nums block mt-1">
                {formatBengaliCurrency(roundedProfit)}
              </span>
            </div>
            <div className="rounded-xl border border-red-200 bg-red-50/70 p-3.5 text-center shadow-2xs">
              <span className="text-[10.5px] text-red-700 font-bold block">এককালীন ঋণ বকেয়া</span>
              <span className="text-sm sm:text-base font-black text-red-700 font-sans tabular-nums block mt-1">
                {formatBengaliCurrency(memberOutstandingLoan)}
              </span>
            </div>
            <div className="rounded-xl bg-[#0F213E] text-white p-3.5 text-center border border-[#C6933A]/50 shadow-2xs">
              <span className="text-[10.5px] text-[#D8A24A] font-bold block">সদস্যের নিট প্রাপ্যমান</span>
              <span className="text-sm sm:text-base font-black text-white font-sans tabular-nums block mt-1">
                {formatBengaliCurrency(netClaimValue)}
              </span>
            </div>
          </div>

          {/* Photo & Detailed Voucher List (Admin Edit / View Descriptions) */}
          <div className="bg-white rounded-2xl border border-[#E2E7F0] p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-3">
                <div className="relative shrink-0">
                  {renderAvatar(selectedMember, 'h-12 w-12 border border-[#0F213E]/20 rounded-xl shadow-xs')}
                  {isAdmin && (
                    <>
                      <label
                        htmlFor="photo-upload-input"
                        className="absolute -bottom-1.5 -right-1.5 p-1 bg-[#0F213E] hover:bg-[#1A3561] text-[#D8A24A] rounded-full border-2 border-white shadow cursor-pointer transition flex items-center justify-center"
                        title="ছবি পরিবর্তন করুন"
                      >
                        <Camera className="h-3 w-3" />
                      </label>
                      <input
                        id="photo-upload-input"
                        type="file"
                        accept="image/*"
                        ref={fileInputRef}
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                    </>
                  )}
                </div>
                <div>
                  <h3 className="text-xs sm:text-sm font-extrabold text-[#0F213E]">
                    সদস্যের লেনদেনের বিস্তারিত বিবরণ ও সংশোধন ({toBanglaNumber(unifiedPassbookRows.length)} টি)
                  </h3>
                  <p className="text-[11px] text-slate-500 font-sans">
                    প্রতিটি এন্ট্রির বিবরণ/নোট দেখুন এবং প্রয়োজনে এডিট বা ডিলিট করুন।
                  </p>
                </div>
              </div>

              {isAdmin && (!selectedMember.avatarUrl || selectedMember.avatarUrl.startsWith('g-')) && (
                <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-200 self-start sm:self-center">
                  <span className="text-[10px] font-bold text-slate-500 mr-1">অ্যাভাটার রঙ:</span>
                  {PRESET_GRADIENTS.map((p) => {
                    const isSelected = selectedMember.avatarUrl === p.id || (!selectedMember.avatarUrl && p.id === 'g-navy');
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleSetPresetGradient(p.id)}
                        className={`w-4 h-4 rounded-full bg-gradient-to-br ${p.class} border cursor-pointer transition ${
                          isSelected ? 'border-[#C6933A] ring-2 ring-[#C6933A]/60 scale-110' : 'border-slate-300'
                        }`}
                        title={p.name}
                      />
                    );
                  })}
                </div>
              )}
            </div>

            {unifiedPassbookRows.length === 0 ? (
              <p className="text-center text-xs text-slate-400 italic py-4">
                কোনো লেনদেনের বিবরণ পাওয়া যায়নি।
              </p>
            ) : (
              <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto pr-1">
                {unifiedPassbookRows.slice().reverse().map((row) => (
                  <div key={row.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold text-[#0F213E] truncate">{row.description}</p>
                      <p className="text-[10.5px] text-slate-500 font-sans">
                        {formatPassbookDate(row.date)} ·{' '}
                        {row.kind === 'deposit'
                          ? row.depositAmt > 0
                            ? `সঞ্চয় জমা: ${formatBengaliCurrency(row.depositAmt)}`
                            : `সঞ্চয় ফেরত: ${formatBengaliCurrency(row.returnAmt)}`
                          : row.loanAmt > 0
                          ? `এককালীন ঋণ প্রদান: ${formatBengaliCurrency(row.loanAmt)}`
                          : `ঋণ ফেরত: ${formatBengaliCurrency(row.loanRecAmt)}`}
                      </p>
                    </div>
                    {isAdmin && row.kind === 'deposit' && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartEditDeposit(row.rawDeposit)}
                          className="p-2 rounded-lg bg-slate-100 hover:bg-[#FDF8EC] text-[#0F213E] transition cursor-pointer"
                          title="সম্পাদনা"
                        >
                          <Edit className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteDepositItem(row.rawDeposit)}
                          className="p-2 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 transition cursor-pointer"
                          title="মুছে ফেলুন"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </motion.div>
    );
  };

  const handlePrintStatement = (includeProfitAndDue: boolean = showProfitAndDueInPassbook) => {
    if (!selectedMember) return;

    const printFrameId = 'member-statement-print-iframe';
    let printFrame = document.getElementById(printFrameId) as HTMLIFrameElement;
    if (!printFrame) {
      printFrame = document.createElement('iframe');
      printFrame.id = printFrameId;
      printFrame.style.position = 'fixed';
      printFrame.style.right = '0';
      printFrame.style.bottom = '0';
      printFrame.style.width = '0';
      printFrame.style.height = '0';
      printFrame.style.border = '0';
      document.body.appendChild(printFrame);
    }

    const frameDoc = printFrame.contentDocument || printFrame.contentWindow?.document;
    if (!frameDoc) return;

    const now = new Date();
    const dateStr = `${toBanglaNumber(String(now.getDate()).padStart(2, '0'))}/${toBanglaNumber(String(now.getMonth() + 1).padStart(2, '0'))}/${toBanglaNumber(now.getFullYear())} ইং`;
    const resolvedLogo = shmLogo.startsWith('/') ? `${window.location.origin}${shmLogo}` : shmLogo;

    const row4RightLabel = includeProfitAndDue ? 'লভ্যাংশ ও বকেয়া:' : 'নিবন্ধন তারিখ:';
    const row4RightValue = includeProfitAndDue
      ? `লভ্যাংশ ${formatBengaliCurrency(roundedProfit)}${memberOutstandingLoan > 0 ? ' / ঋণ ' + formatBengaliCurrency(memberOutstandingLoan) : ''}`
      : formatPassbookDate(selectedMember.createdAt);

    const tableRowsHtml = unifiedPassbookRows.length === 0
      ? `<tr><td colspan="6" style="padding: 24px; text-align: center; color: #64748b; font-style: italic; background:#fff;">কোনো সঞ্চয় বা এককালীন ঋণের লেনদেন পাওয়া যায়নি</td></tr>`
      : unifiedPassbookRows.map((row, idx) => `
        <tr style="background-color: ${idx % 2 === 1 ? '#EDF3FA' : '#FFFFFF'};">
          <td style="border-right: 1px solid #D6E1EE; border-bottom: 1px solid #D6E1EE; padding: 7px 10px; text-align:center; font-weight: 600; color:#1E293B;">${formatPassbookDate(row.date)}</td>
          <td style="border-right: 1px solid #D6E1EE; border-bottom: 1px solid #D6E1EE; padding: 7px 10px; text-align: right; font-weight: 600; color:#0C2B57;">${formatPassbookAmount(row.loanAmt)}</td>
          <td style="border-right: 1px solid #D6E1EE; border-bottom: 1px solid #D6E1EE; padding: 7px 10px; text-align: right; font-weight: 600; color:#0C2B57;">${formatPassbookAmount(row.loanRecAmt)}</td>
          <td style="border-right: 1px solid #D6E1EE; border-bottom: 1px solid #D6E1EE; padding: 7px 10px; text-align: right; font-weight: 600; color:#0C2B57;">${formatPassbookAmount(row.depositAmt)}</td>
          <td style="border-right: 1px solid #D6E1EE; border-bottom: 1px solid #D6E1EE; padding: 7px 10px; text-align: right; font-weight: 600; color:#0C2B57;">${formatPassbookAmount(row.returnAmt)}</td>
          <td style="border-bottom: 1px solid #D6E1EE; padding: 7px 10px; text-align: right; font-weight: 700; color: #0C2B57;">${formatBengaliCurrency(row.balance)}</td>
        </tr>
      `).join('');

    const content = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>${selectedMember.name} - A4 পাসবই বিবরণী</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400;500;600;700;800&family=Hind+Siliguri:wght@400;600;700&display=swap');
          @page {
            size: A4 portrait;
            margin: 12mm;
          }
          * {
            box-sizing: border-box;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body {
            font-family: 'Noto Sans Bengali', 'Hind Siliguri', 'SolaimanLipi', Arial, sans-serif;
            color: #0C2B57;
            margin: 0;
            padding: 6mm;
            box-sizing: border-box;
            background: #fff;
            font-size: 11px;
            line-height: 1.6;
          }
          .outer-frame {
            width: 100%;
            border: 2.5px solid #0C2B57;
            border-radius: 18px;
            padding: 5px;
            min-height: 248mm;
            height: auto;
            box-sizing: border-box;
            display: flex;
            flex-direction: column;
          }
          .inner-frame {
            border: 1.5px solid #0C2B57;
            border-radius: 15px;
            padding: 20px 26px;
            flex: 1;
            box-sizing: border-box;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            position: relative;
            overflow: visible;
          }
          .watermark {
            position: absolute;
            inset: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            opacity: 0.06;
            pointer-events: none;
            overflow: hidden;
            border-radius: 15px;
          }
          .watermark img {
            width: 240px;
            height: 240px;
            object-fit: contain;
          }
          .content-top {
            position: relative;
            z-index: 2;
          }
          .header-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            border-bottom: 1px solid #E2E8F0;
            padding-bottom: 14px;
            margin-bottom: 14px;
          }
          .logo-box {
            width: 52px;
            height: 52px;
            border-radius: 999px;
            border: 1px solid #E2E8F0;
            padding: 4px;
            background: #fff;
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
          }
          .logo-box img {
            width: 100%;
            height: 100%;
            border-radius: 999px;
            object-fit: contain;
          }
          .header-center {
            flex: 1;
            text-align: center;
          }
          .header-spacer {
            width: 52px;
            flex-shrink: 0;
          }
          .org-name { font-size: 20px; font-weight: 700; color: #0C2B57; margin: 0; line-height: 1.4; }
          .org-addr { font-size: 11px; color: #64748B; margin: 3px 0 8px 0; font-weight: 600; line-height: 1.5; }
          .subtitle-pill {
            display: inline-block;
            background: #F8FAFC;
            border: 1px solid #E2E8F0;
            border-radius: 999px;
            padding: 5px 16px;
            font-size: 11px;
            font-weight: 700;
            color: #0C2B57;
            line-height: 1.5;
          }
          .meta-table {
            width: 100%;
            table-layout: fixed;
            border-collapse: collapse;
            margin-bottom: 14px;
            border: 1px solid #D8E1EC;
          }
          .meta-table td {
            border: 1px solid #E5ECF4;
            padding: 6px 8px;
            font-size: 11px;
            height: auto !important;
            min-height: 32px;
            line-height: 1.6 !important;
            overflow: visible !important;
            white-space: normal !important;
            word-break: normal !important;
            overflow-wrap: normal !important;
          }
          .meta-table tr:first-child td {
            padding-top: 8px;
            padding-bottom: 8px;
          }
          .meta-label { color: #64748B; font-weight: 500; }
          .meta-val { color: #0C2B57; font-weight: 700; }
          .ledger-table {
            width: 100%;
            border-collapse: collapse;
            border: 1px solid #0C2B57;
            margin-bottom: 16px;
          }
          .ledger-table th {
            background: #0C2B57;
            color: #fff;
            padding: 7px 10px;
            font-size: 10.5px;
            font-weight: 700;
            line-height: 1.5;
            border-right: 1px solid rgba(255,255,255,0.18);
          }
          .ledger-table tfoot td {
            background: #0C2B57;
            color: #fff;
            padding: 8px 10px;
            font-weight: 700;
            border-right: 1px solid rgba(255,255,255,0.18);
          }
          .sig-table {
            position: relative;
            z-index: 2;
            width: 100%;
            margin-top: 28px;
            border-top: 1px dashed #CBD5E1;
          }
          .sig-table td { width: 50%; text-align: center; padding-top: 38px; }
          .sig-line { width: 170px; border-top: 1px solid #64748B; margin: 0 auto; padding-top: 5px; font-weight: 700; color: #475569; }
        </style>
      </head>
      <body>
        <div class="outer-frame">
          <div class="inner-frame">
            <div class="watermark">
              <img src="${resolvedLogo}" alt="" />
            </div>

            <div class="content-top">
              <div class="header-row">
                <div class="logo-box">
                  <img src="${resolvedLogo}" alt="লোগো" />
                </div>
                <div class="header-center">
                  <div class="org-name">অধ্যক্ষ ছৈয়দ শামশুল হুদা(রা:) স্মৃতি সংসদ</div>
                  <div class="org-addr">সোনারগাঁও, ধামাইর হাট, রাঙ্গুনিয়া, চট্টগ্রাম।</div>
                  <div class="subtitle-pill">সদস্যের সঞ্চয়, লভ্যাংশ ও এককালীন ঋণের পাসবই বিবরণী</div>
                </div>
                <div class="header-spacer"></div>
              </div>

              <table class="meta-table">
                <colgroup>
                  <col style="width: 18%;" />
                  <col style="width: 32%;" />
                  <col style="width: 19%;" />
                  <col style="width: 31%;" />
                </colgroup>
                <tr>
                  <td class="meta-label">সদস্যের নাম:</td>
                  <td class="meta-val" style="color:#0F172A;">${selectedMember.name}</td>
                  <td class="meta-label">ঠিকানা / সমিতি:</td>
                  <td class="meta-val" style="color:#0F172A;">${selectedMember.address}</td>
                </tr>
                <tr>
                  <td class="meta-label">সদস্য নম্বর:</td>
                  <td class="meta-val">${toBanglaNumber(selectedMember.id)}</td>
                  <td class="meta-label">মুদ্রণ তারিখ:</td>
                  <td class="meta-val">${dateStr}</td>
                </tr>
                <tr>
                  <td class="meta-label">হিসাব নম্বর:</td>
                  <td class="meta-val">${getDigitalIdForMember(selectedMember)}</td>
                  <td class="meta-label">নিট সঞ্চয় স্থিতি:</td>
                  <td class="meta-val">${formatBengaliCurrency(memberBalanceAll)}</td>
                </tr>
                <tr>
                  <td class="meta-label">মোবাইল নম্বর:</td>
                  <td class="meta-val" style="color:#0F172A;">${toBanglaNumber(selectedMember.mobile)}</td>
                  <td class="meta-label">${row4RightLabel}</td>
                  <td class="meta-val">${row4RightValue}</td>
                </tr>
              </table>

              <div style="border: 1px solid #0C2B57; border-radius: 8px; overflow: hidden; margin-bottom: 12px; background: #fff;">
                <div style="background: #0C2B57; color: #fff; padding: 5px 10px; display: flex; justify-content: space-between; align-items: center; font-size: 10.5px; font-weight: 700;">
                  <span>মাসিক আমানত ও অগ্রিম/বকেয়া হিসাব (${depositDueStatus.currentMonthLabel} পর্যন্ত)</span>
                  <span style="color: #F2C97D; font-size: 9.5px; font-weight: 600;">বেইজ: ডিসে. ২০২৪ + ৳৫০০/মাস · আদায় ${toBanglaNumber(depositDueStatus.coveragePercent)}%</span>
                </div>
                <table style="width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 10px;">
                  <colgroup>
                    <col style="width: 16%;" />
                    <col style="width: 17%;" />
                    <col style="width: 16.5%;" />
                    <col style="width: 16.5%;" />
                    <col style="width: 17%;" />
                    <col style="width: 17%;" />
                  </colgroup>
                  <thead>
                    <tr style="background: #EDF3FA; color: #0C2B57; border-bottom: 1px solid #D8E1EC;">
                      <th style="padding: 5px 4px; border-right: 1px solid #D8E1EC; text-align: center;">২০২৪ ডিসে. বেইজ</th>
                      <th style="padding: 5px 4px; border-right: 1px solid #D8E1EC; text-align: center;">চলমান (${toBanglaNumber(depositDueStatus.ongoingMonths)} × ৳৫০০)</th>
                      <th style="padding: 5px 4px; border-right: 1px solid #D8E1EC; text-align: center;">মোট নির্ধারিত</th>
                      <th style="padding: 5px 4px; border-right: 1px solid #D8E1EC; text-align: center;">মোট জমাকৃত</th>
                      <th style="padding: 5px 4px; border-right: 1px solid #D8E1EC; text-align: center;">বকেয়া (মাস ও টাকা)</th>
                      <th style="padding: 5px 4px; text-align: center;">অগ্রিম (মাস ও টাকা)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr style="font-weight: 700; color: #0C2B57;">
                      <td style="padding: 6px 4px; border-right: 1px solid #E5ECF4; text-align: center;">${formatBengaliCurrency(depositDueStatus.baseTarget)}</td>
                      <td style="padding: 6px 4px; border-right: 1px solid #E5ECF4; text-align: center;">${formatBengaliCurrency(depositDueStatus.ongoingExpected)}</td>
                      <td style="padding: 6px 4px; border-right: 1px solid #E5ECF4; text-align: center; font-weight: 800;">${formatBengaliCurrency(depositDueStatus.totalExpectedTillNow)}</td>
                      <td style="padding: 6px 4px; border-right: 1px solid #E5ECF4; text-align: center; color: #065F46; font-weight: 800;">${formatBengaliCurrency(memberBalanceAll)}</td>
                      <td style="padding: 6px 4px; border-right: 1px solid #E5ECF4; text-align: center; color: ${depositDueStatus.dueAmount > 0 ? '#B91C1C' : '#94A3B8'}; font-weight: 800;">
                        ${depositDueStatus.dueAmount > 0 ? `${depositDueStatus.dueRemainder === 0 ? `${toBanglaNumber(depositDueStatus.dueWholeMonths)} মাস` : `${toBanglaNumber(depositDueStatus.dueMonthsEquivalent)} মাস`} · ${formatBengaliCurrency(depositDueStatus.dueAmount)}` : '০ মাস · –'}
                      </td>
                      <td style="padding: 6px 4px; text-align: center; color: ${depositDueStatus.advanceAmount > 0 ? '#047857' : '#94A3B8'}; font-weight: 800;">
                        ${depositDueStatus.advanceAmount > 0 ? `${depositDueStatus.advanceRemainder === 0 ? `${toBanglaNumber(depositDueStatus.advanceWholeMonths)} মাস` : `${toBanglaNumber(depositDueStatus.advanceMonthsEquivalent)} মাস`} · ${formatBengaliCurrency(depositDueStatus.advanceAmount)}` : '–'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <table class="ledger-table">
                <thead>
                  <tr>
                    <th style="text-align:center;">তারিখ</th>
                    <th style="text-align:right;">এককালীন ঋণ প্রদান</th>
                    <th style="text-align:right;">ঋণ ফেরত</th>
                    <th style="text-align:right;">সঞ্চয় জমা</th>
                    <th style="text-align:right;">সঞ্চয় ফেরত</th>
                    <th style="text-align:right; border-right:none;">ব্যালেন্স</th>
                  </tr>
                </thead>
                <tbody>
                  ${tableRowsHtml}
                </tbody>
                <tfoot>
                  <tr>
                    <td style="text-align:center;">সর্বমোট</td>
                    <td style="text-align:right;">${formatPassbookAmount(periodLoanDisbursed)}</td>
                    <td style="text-align:right;">${formatPassbookAmount(periodLoanRecovered)}</td>
                    <td style="text-align:right;">${formatPassbookAmount(memberTotalDeposited)}</td>
                    <td style="text-align:right;">${formatPassbookAmount(memberTotalReturned)}</td>
                    <td style="text-align:right; border-right:none;">${formatBengaliCurrency(memberBalance)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <table class="sig-table">
              <tr>
                <td><div class="sig-line">হিসাবরক্ষক / কোষাধ্যক্ষের স্বাক্ষর</div></td>
                <td><div class="sig-line">সভাপতি / সম্পাদকের স্বাক্ষর</div></td>
              </tr>
            </table>
          </div>
        </div>
      </body>
      </html>
    `;

    frameDoc.open();
    frameDoc.write(content);
    frameDoc.close();

    setTimeout(() => {
      printFrame.contentWindow?.focus();
      printFrame.contentWindow?.print();
      setIsStatementPreviewOpen(false);
    }, 450);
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
                <span className="text-[10px] uppercase bg-[#FDF8EC] text-[#0F213E] border border-[#C6933A]/40 px-3 py-1 rounded-full font-black tracking-wider font-sans">
                  পোস্টিং সফল হয়েছে
                </span>
                <p className="text-xs sm:text-sm font-bold text-[#0F213E] mt-2 font-sans leading-relaxed">
                  {notification.message}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNotification(null)}
                className="w-full py-2.5 bg-[#0F213E] hover:bg-[#1A3561] text-white rounded-xl text-xs font-bold transition-all shadow-md active:scale-95 cursor-pointer font-sans"
              >
                ঠিক আছে (OK)
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Floating Identity Card Preview Dialog Modal */}
      {isCardPreviewOpen && selectedMember && (
        <div className="fixed inset-0 bg-[#091428]/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-2xl shadow-2xl border border-[#E2E7F0] max-w-sm w-full max-h-[90dvh] overflow-y-auto p-5 space-y-5 relative"
          >
            <div className="flex justify-between items-center border-b border-slate-100 pb-2.5">
              <h3 className="font-bold text-sm text-[#0F213E] flex items-center gap-1.5">
                <CreditCard className="h-4.5 w-4.5 text-[#C6933A]" />
                স্মৃতি সংসদ ডিজিটাল সদস্য কার্ড
              </h3>
              <button
                type="button"
                onClick={() => setIsCardPreviewOpen(false)}
                className="text-slate-600 hover:text-[#0F213E] px-2.5 py-1 text-xs font-bold rounded-lg bg-slate-100 cursor-pointer"
              >
                বন্ধ করুন
              </button>
            </div>

            {/* Navy & Gold ID Card layout */}
            <div id="member-id-card-view" className="w-full aspect-[1.586/1] rounded-2xl bg-gradient-to-br from-[#0F213E] via-[#142B4F] to-[#0B1930] p-4 text-white relative flex flex-col justify-between overflow-hidden shadow-2xl border-2 border-[#C6933A]">
              <div className="flex justify-between items-start border-b border-white/10 pb-2">
                <div>
                  <h4 className="text-[10px] font-extrabold text-[#D8A24A] leading-tight uppercase font-serif">অ:ছৈ: শামশুল হুদা(রা:)</h4>
                  <p className="text-[7px] text-slate-300 mt-0.5 tracking-wider font-semibold">শামশুল হুদা(রা:) স্মৃতি সংসদ</p>
                </div>
                <img
                  src={shmLogo}
                  alt="Logo"
                  className="rounded-full h-5 w-5 object-cover shrink-0 bg-white p-0.5"
                  referrerPolicy="no-referrer"
                />
              </div>

              <div className="flex items-center gap-3 py-1">
                {renderAvatar(selectedMember, 'h-14 w-14 object-cover rounded-lg border border-[#C6933A]')}
                <div className="space-y-1 min-w-0">
                  <p className="font-extrabold text-[11px] text-white leading-tight truncate">{selectedMember.name}</p>
                  <p className="text-[7.5px] text-slate-300 leading-tight">
                    ডিজিটাল আইডি: <span className="font-extrabold text-[#D8A24A] font-sans tracking-wide bg-black/30 px-1 py-0.5 rounded">{getDigitalIdForMember(selectedMember)}</span>
                  </p>
                  <p className="text-[7.5px] text-slate-300 leading-tight">
                    সদস্য নম্বর: <span className="font-semibold text-white font-sans">{toBanglaNumber(selectedMember.id)}</span>
                  </p>
                  <p className="text-[7.5px] text-slate-300 leading-tight">
                    মোবাইল: <span className="font-sans text-[#F2C97D] font-medium">{selectedMember.mobile}</span>
                  </p>
                  <p className="text-[7.5px] text-slate-300 leading-tight truncate">
                    ঠিকানা: <span className="font-medium text-white">{selectedMember.address}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-end justify-between border-t border-white/10 pt-2 text-[7px] text-slate-300">
                <div className="flex flex-col">
                  <span>নিবন্ধন: {toBanglaNumber(selectedMember.createdAt)}</span>
                  <span className="text-[#D8A24A] font-bold">STATUS: ACTIVE</span>
                </div>
                <div className="text-right">
                  <span className="font-serif italic font-semibold text-white/60 block">সচিবের স্বাক্ষর</span>
                  <div className="h-2 w-12 bg-transparent border-b border-[#D8A24A]/60 inline-block"></div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="w-1/2 py-2.5 bg-[#0F213E] hover:bg-[#1A3561] text-white font-bold text-xs rounded-xl cursor-pointer transition flex items-center justify-center gap-1 shadow-sm"
              >
                <Printer className="h-4 w-4 text-[#D8A24A]" />
                আইডি প্রিন্ট
              </button>
              <button
                type="button"
                onClick={() => downloadElementAsImage('member-id-card-view', `সদস্য_আইডি_কার্ড_${selectedMember.name}`)}
                className="w-1/2 py-2.5 bg-[#C6933A] hover:bg-[#B3812D] text-[#0F213E] font-extrabold text-xs rounded-xl cursor-pointer transition flex items-center justify-center gap-1 shadow-sm"
              >
                <ImageIcon className="h-4 w-4" />
                ছবি (PNG)
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Export Permission Modal for PNG / Native A4 PDF ("লভ্যাংশ ও বকেয়া" Show/Hide Permission) */}
      {exportPermissionModal && selectedMember && (
        <div className="print-hide fixed inset-0 bg-[#091428]/65 backdrop-blur-xs flex items-center justify-center z-[70] p-4">
          <div className="fixed inset-0" onClick={() => !isExportingImage && setExportPermissionModal(null)} />
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="relative z-10 bg-white rounded-2xl shadow-2xl border border-[#E2E7F0] max-w-md w-full max-h-[90dvh] overflow-y-auto p-5 sm:p-6 space-y-4"
          >
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-sm text-[#0F213E] flex items-center gap-2">
                {exportPermissionModal.format === 'png' ? (
                  <ImageIcon className="h-4.5 w-4.5 text-[#C6933A]" />
                ) : (
                  <Printer className="h-4.5 w-4.5 text-[#C6933A]" />
                )}
                <span>পাসবই রপ্তানি অনুমতি (A4 {exportPermissionModal.format === 'png' ? 'ছবি' : 'নেটিভ প্রিন্ট / PDF'})</span>
              </h3>
              <button
                type="button"
                disabled={isExportingImage}
                onClick={() => setExportPermissionModal(null)}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-[#0F213E] leading-relaxed">
                সদস্য <span className="text-[#C6933A]">"{selectedMember.name}"</span>-এর A4 পাসবই ছবি বা পিডিএফ তৈরি করার সময় <strong>“লভ্যাংশ ও বকেয়া”</strong> অংশটি কি দেখাবেন নাকি হাইড (গোপন) রাখবেন?
              </p>

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setPendingProfitChoice(true)}
                  className={`w-full text-left p-3.5 rounded-xl border-2 transition cursor-pointer flex items-start gap-3 ${
                    pendingProfitChoice
                      ? 'border-[#0C2B57] bg-[#F3F7FC]'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className={`mt-0.5 h-4 w-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                    pendingProfitChoice ? 'border-[#0C2B57] bg-[#0C2B57]' : 'border-slate-400'
                  }`}>
                    {pendingProfitChoice && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                  </div>
                  <div className="space-y-0.5 text-xs">
                    <p className="font-extrabold text-[#0C2B57] flex items-center gap-1.5">
                      <Eye className="h-3.5 w-3.5 text-[#C6933A]" />
                      <span>হ্যাঁ, “লভ্যাংশ ও বকেয়া” দেখান</span>
                    </p>
                    <p className="text-[11px] text-slate-600 font-sans">
                      তথ্য ছকে দেখাবে: লভ্যাংশ {formatBengaliCurrency(roundedProfit)}
                      {memberOutstandingLoan > 0 ? ` / ঋণ ${formatBengaliCurrency(memberOutstandingLoan)}` : ''}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPendingProfitChoice(false)}
                  className={`w-full text-left p-3.5 rounded-xl border-2 transition cursor-pointer flex items-start gap-3 ${
                    !pendingProfitChoice
                      ? 'border-[#0C2B57] bg-[#F3F7FC]'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className={`mt-0.5 h-4 w-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                    !pendingProfitChoice ? 'border-[#0C2B57] bg-[#0C2B57]' : 'border-slate-400'
                  }`}>
                    {!pendingProfitChoice && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                  </div>
                  <div className="space-y-0.5 text-xs">
                    <p className="font-extrabold text-[#0C2B57] flex items-center gap-1.5">
                      <EyeOff className="h-3.5 w-3.5 text-slate-500" />
                      <span>না, “লভ্যাংশ ও বকেয়া” হাইড (গোপন) করুন</span>
                    </p>
                    <p className="text-[11px] text-slate-600 font-sans">
                      ছবি ও পিডিএফ থেকে লভ্যাংশ ও বকেয়া বাদ থাকবে (বদলে নিবন্ধন তারিখ দেখাবে)।
                    </p>
                  </div>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 pt-2 border-t border-slate-100 text-xs">
              <button
                type="button"
                disabled={isExportingImage}
                onClick={() => setExportPermissionModal(null)}
                className="py-2.5 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer disabled:opacity-50"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={isExportingImage}
                onClick={() => handleConfirmExportWithPermission('png')}
                className={`flex-1 py-2.5 px-3 rounded-xl font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition disabled:opacity-60 ${
                  exportPermissionModal.format === 'png'
                    ? 'bg-[#0F213E] hover:bg-[#1A3561] text-white shadow-sm'
                    : 'bg-[#F7F5EE] hover:bg-[#EFECE1] text-[#0F213E] border border-[#CBD5E1]'
                }`}
              >
                <ImageIcon className="h-4 w-4 text-[#D8A24A]" />
                <span>{isExportingImage ? 'তৈরি হচ্ছে...' : 'ছবি (PNG)'}</span>
              </button>
              <button
                type="button"
                disabled={isExportingImage}
                onClick={() => handleConfirmExportWithPermission('pdf')}
                className={`flex-1 py-2.5 px-3 rounded-xl font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition disabled:opacity-60 ${
                  exportPermissionModal.format === 'pdf'
                    ? 'bg-[#C6933A] hover:bg-[#B3812D] text-[#0F213E] shadow-sm'
                    : 'bg-[#F7F5EE] hover:bg-[#EFECE1] text-[#0F213E] border border-[#CBD5E1]'
                }`}
              >
                <Printer className="h-4 w-4" />
                <span>নেটিভ প্রিন্ট (PDF)</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Printable Statement PDF Preview Modal */}
      {isStatementPreviewOpen && selectedMember && (
        <div className="fixed inset-0 bg-[#091428]/60 backdrop-blur-xs flex items-center justify-center z-50 p-3 sm:p-4">
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-2xl shadow-2xl border border-[#E2E7F0] max-w-4xl w-full max-h-[90dvh] overflow-y-auto p-4 sm:p-6 space-y-4 relative"
          >
            <div className="flex flex-wrap justify-between items-center gap-2 border-b border-slate-200 pb-3">
              <h3 className="font-extrabold text-sm text-[#0F213E] flex items-center gap-2">
                <Notebook className="h-5 w-5 text-[#C6933A]" />
                <span>সদস্য পাসবই বিবরণী পত্র (A4 প্রিন্ট ও PDF)</span>
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowProfitAndDueInPassbook((prev) => !prev)}
                  className="py-1 px-2.5 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-bold text-[#0C2B57] flex items-center gap-1 cursor-pointer"
                >
                  {showProfitAndDueInPassbook ? <Eye className="h-3.5 w-3.5 text-[#C6933A]" /> : <EyeOff className="h-3.5 w-3.5 text-slate-500" />}
                  <span>{showProfitAndDueInPassbook ? 'লভ্যাংশ ও বকেয়া: চালু' : 'লভ্যাংশ ও বকেয়া: হাইড'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsStatementPreviewOpen(false)}
                  className="text-slate-600 hover:text-[#0F213E] px-3 py-1 text-xs font-bold rounded-lg bg-slate-100 cursor-pointer"
                >
                  বন্ধ করুন
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <div id="member-statement-print-view" className="w-[794px] mx-auto p-[18mm] box-border bg-white">
                <div className="passbook-outer-frame w-full min-h-[252mm] h-auto box-border border-[2.5px] border-[#0C2B57] rounded-[18px] p-1 bg-white flex flex-col">
                  <div className="passbook-inner-frame flex-1 box-border border-[1.5px] border-[#0C2B57] rounded-[13px] p-6 space-y-4 text-[#0C2B57]">
                  <div className="text-center border-b border-slate-200 pb-3.5">
                    <h4 className="font-bold text-lg text-[#0C2B57] leading-[1.4]">অধ্যক্ষ ছৈয়দ শামশুল হুদা(রা:) স্মৃতি সংসদ</h4>
                    <p className="text-[11px] text-slate-500 font-semibold leading-[1.5]">সোনারগাঁও, ধামাইর হাট, রাঙ্গুনিয়া, চট্টগ্রাম।</p>
                    <span className="inline-block mt-1.5 bg-[#F8FAFC] text-[#0C2B57] text-[11px] px-3.5 py-1 rounded-full font-bold border border-slate-200 shadow-2xs leading-[1.5]">
                      সদস্যের সঞ্চয়, লভ্যাংশ ও এককালীন ঋণের পাসবই বিবরণী
                    </span>
                  </div>

                  <div className="border border-[#D8E1EC] rounded-lg overflow-visible bg-white">
                    <div className="passbook-info-grid w-full text-xs">
                      <div
                        className="passbook-info-row passbook-info-row-first border-b border-[#E5ECF4]"
                        style={{ display: 'grid', gridTemplateColumns: '18% 32% 19% 31%', width: '100%' }}
                      >
                        <div className="passbook-meta-cell passbook-meta-col-1 text-slate-500 font-medium border-r border-[#E5ECF4]">সদস্যের নাম:</div>
                        <div className="passbook-meta-cell passbook-meta-col-2 passbook-meta-value font-bold text-slate-900 font-sans border-r border-[#E5ECF4]">{selectedMember.name}</div>
                        <div className="passbook-meta-cell passbook-meta-col-3 text-slate-500 font-medium border-r border-[#E5ECF4]">ঠিকানা:</div>
                        <div className="passbook-meta-cell passbook-meta-col-4 passbook-meta-value font-bold text-slate-900 font-sans">{selectedMember.address}</div>
                      </div>
                      <div
                        className="passbook-info-row border-b border-[#E5ECF4]"
                        style={{ display: 'grid', gridTemplateColumns: '18% 32% 19% 31%', width: '100%' }}
                      >
                        <div className="passbook-meta-cell passbook-meta-col-1 text-slate-500 font-medium border-r border-[#E5ECF4]">সদস্য নম্বর:</div>
                        <div className="passbook-meta-cell passbook-meta-col-2 passbook-meta-value font-bold font-sans border-r border-[#E5ECF4]">{toBanglaNumber(selectedMember.id)}</div>
                        <div className="passbook-meta-cell passbook-meta-col-3 text-slate-500 font-medium border-r border-[#E5ECF4]">হিসাব নম্বর:</div>
                        <div className="passbook-meta-cell passbook-meta-col-4 passbook-meta-value font-bold font-sans">{getDigitalIdForMember(selectedMember)}</div>
                      </div>
                      <div
                        className="passbook-info-row"
                        style={{ display: 'grid', gridTemplateColumns: '18% 32% 19% 31%', width: '100%' }}
                      >
                        <div className="passbook-meta-cell passbook-meta-col-1 text-slate-500 font-medium border-r border-[#E5ECF4]">মোবাইল নম্বর:</div>
                        <div className="passbook-meta-cell passbook-meta-col-2 passbook-meta-value font-bold text-slate-900 font-sans border-r border-[#E5ECF4]">{toBanglaNumber(selectedMember.mobile)}</div>
                        <div className="passbook-meta-cell passbook-meta-col-3 text-slate-500 font-medium border-r border-[#E5ECF4]">নিট সঞ্চয় স্থিতি:</div>
                        <div className="passbook-meta-cell passbook-meta-col-4 passbook-meta-value font-bold font-sans">{formatBengaliCurrency(memberBalanceAll)}</div>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-lg border border-[#0C2B57] overflow-hidden bg-white">
                    <div className="bg-[#0C2B57] text-white px-3 py-1.5 flex items-center justify-between gap-2 text-[10.5px]">
                      <span className="font-bold">মাসিক আমানত ও অগ্রিম/বকেয়া হিসাব ({depositDueStatus.currentMonthLabel} পর্যন্ত)</span>
                      <span className="text-[#F2C97D] font-semibold text-[10px]">
                        বেইজ: ডিসে. ২০২৪ + ৳৫০০/মাস · আদায় {toBanglaNumber(depositDueStatus.coveragePercent)}%
                      </span>
                    </div>
                    <table className="passbook-due-table w-full border-collapse table-fixed text-[10px]">
                      <colgroup>
                        <col style={{ width: '16%' }} />
                        <col style={{ width: '17%' }} />
                        <col style={{ width: '16.5%' }} />
                        <col style={{ width: '16.5%' }} />
                        <col style={{ width: '17%' }} />
                        <col style={{ width: '17%' }} />
                      </colgroup>
                      <thead>
                        <tr className="bg-[#EDF3FA] text-[#0C2B57] font-bold border-b border-[#D8E1EC]">
                          <th className="py-1.5 px-1.5 border-r border-[#D8E1EC] text-center">২০২৪ ডিসে. বেইজ</th>
                          <th className="py-1.5 px-1.5 border-r border-[#D8E1EC] text-center">চলমান ({toBanglaNumber(depositDueStatus.ongoingMonths)} × ৳৫০০)</th>
                          <th className="py-1.5 px-1.5 border-r border-[#D8E1EC] text-center">মোট নির্ধারিত</th>
                          <th className="py-1.5 px-1.5 border-r border-[#D8E1EC] text-center">মোট জমাকৃত</th>
                          <th className="py-1.5 px-1.5 border-r border-[#D8E1EC] text-center">বকেয়া (মাস ও টাকা)</th>
                          <th className="py-1.5 px-1.5 text-center">অগ্রিম (মাস ও টাকা)</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="bg-white font-sans font-bold text-[#0C2B57]">
                          <td className="py-1.5 px-1.5 border-r border-[#E5ECF4] text-center tabular-nums">{formatBengaliCurrency(depositDueStatus.baseTarget)}</td>
                          <td className="py-1.5 px-1.5 border-r border-[#E5ECF4] text-center tabular-nums">{formatBengaliCurrency(depositDueStatus.ongoingExpected)}</td>
                          <td className="py-1.5 px-1.5 border-r border-[#E5ECF4] text-center tabular-nums font-extrabold">{formatBengaliCurrency(depositDueStatus.totalExpectedTillNow)}</td>
                          <td className="py-1.5 px-1.5 border-r border-[#E5ECF4] text-center tabular-nums text-emerald-800 font-extrabold">{formatBengaliCurrency(memberBalanceAll)}</td>
                          <td className={`py-1.5 px-1.5 border-r border-[#E5ECF4] text-center tabular-nums font-extrabold ${depositDueStatus.dueAmount > 0 ? 'text-red-700' : 'text-slate-400'}`}>
                            {depositDueStatus.dueAmount > 0 ? `${depositDueStatus.dueRemainder === 0 ? `${toBanglaNumber(depositDueStatus.dueWholeMonths)} মাস` : `${toBanglaNumber(depositDueStatus.dueMonthsEquivalent)} মাস`} · ${formatBengaliCurrency(depositDueStatus.dueAmount)}` : '০ মাস · –'}
                          </td>
                          <td className={`py-1.5 px-1.5 text-center tabular-nums font-extrabold ${depositDueStatus.advanceAmount > 0 ? 'text-emerald-700' : 'text-slate-400'}`}>
                            {depositDueStatus.advanceAmount > 0 ? `${depositDueStatus.advanceRemainder === 0 ? `${toBanglaNumber(depositDueStatus.advanceWholeMonths)} মাস` : `${toBanglaNumber(depositDueStatus.advanceMonthsEquivalent)} মাস`} · ${formatBengaliCurrency(depositDueStatus.advanceAmount)}` : '–'}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div className="overflow-hidden rounded-lg border border-[#0C2B57]">
                    <table className="w-full border-collapse text-[11px]">
                      <thead>
                        <tr className="bg-[#0C2B57] text-white">
                          <th className="py-2 px-2.5 border-r border-white/15 text-center">তারিখ</th>
                          <th className="py-2 px-2.5 border-r border-white/15 text-right">এককালীন ঋণ প্রদান</th>
                          <th className="py-2 px-2.5 border-r border-white/15 text-right">ঋণ ফেরত</th>
                          <th className="py-2 px-2.5 border-r border-white/15 text-right">সঞ্চয় জমা</th>
                          <th className="py-2 px-2.5 border-r border-white/15 text-right">সঞ্চয় ফেরত</th>
                          <th className="py-2 px-2.5 text-right">ব্যালেন্স</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#D6E1EE] font-sans">
                        {unifiedPassbookRows.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="py-6 text-center text-slate-400 italic">কোনো লেনদেন পাওয়া যায়নি</td>
                          </tr>
                        ) : (
                          unifiedPassbookRows.map((row, idx) => (
                            <tr key={row.id} className={idx % 2 === 1 ? 'bg-[#EDF3FA]' : 'bg-white'}>
                              <td className="py-1.5 px-2.5 border-r border-[#D6E1EE] text-center whitespace-nowrap font-semibold text-slate-800">{formatPassbookDate(row.date)}</td>
                              <td className="py-1.5 px-2.5 border-r border-[#D6E1EE] text-right font-semibold tabular-nums">{formatPassbookAmount(row.loanAmt)}</td>
                              <td className="py-1.5 px-2.5 border-r border-[#D6E1EE] text-right font-semibold tabular-nums">{formatPassbookAmount(row.loanRecAmt)}</td>
                              <td className="py-1.5 px-2.5 border-r border-[#D6E1EE] text-right font-semibold tabular-nums">{formatPassbookAmount(row.depositAmt)}</td>
                              <td className="py-1.5 px-2.5 border-r border-[#D6E1EE] text-right font-semibold tabular-nums">{formatPassbookAmount(row.returnAmt)}</td>
                              <td className="py-1.5 px-2.5 text-right font-extrabold tabular-nums">{formatBengaliCurrency(row.balance)}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                      <tfoot>
                        <tr className="bg-[#0C2B57] text-white font-bold">
                          <td className="py-2 px-2.5 text-center border-r border-white/15">সর্বমোট</td>
                          <td className="py-2 px-2.5 text-right border-r border-white/15 tabular-nums">{formatPassbookAmount(periodLoanDisbursed)}</td>
                          <td className="py-2 px-2.5 text-right border-r border-white/15 tabular-nums">{formatPassbookAmount(periodLoanRecovered)}</td>
                          <td className="py-2 px-2.5 text-right border-r border-white/15 tabular-nums">{formatPassbookAmount(memberTotalDeposited)}</td>
                          <td className="py-2 px-2.5 text-right border-r border-white/15 tabular-nums">{formatPassbookAmount(memberTotalReturned)}</td>
                          <td className="py-2 px-2.5 text-right tabular-nums">{formatBengaliCurrency(memberBalance)}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>

                  <div className="border-t border-dashed border-slate-300 pt-7 grid grid-cols-2 gap-6 text-center text-[10.5px] font-bold text-slate-600">
                    <div>
                      <div className="w-36 mx-auto border-t border-slate-400 pt-1">হিসাবরক্ষক / কোষাধ্যক্ষের স্বাক্ষর</div>
                    </div>
                    <div>
                      <div className="w-36 mx-auto border-t border-slate-400 pt-1">সভাপতি / সম্পাদকের স্বাক্ষর</div>
                    </div>
                  </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full">
              <button
                type="button"
                onClick={() => handlePrintStatement(showProfitAndDueInPassbook)}
                className="flex-1 py-2.5 bg-[#0F213E] hover:bg-[#1A3561] text-white font-extrabold text-xs rounded-xl cursor-pointer transition flex items-center justify-center gap-1.5 shadow-sm active:scale-95"
              >
                <Printer className="h-4 w-4 text-[#D8A24A]" />
                প্রিন্ট ও পিডিএফ
              </button>

              <button
                type="button"
                onClick={() => downloadElementAsImage('member-statement-print-view', `সদস্য_বিবরণী_A4_${selectedMember.name}`, { width: 794, minHeight: 1123 })}
                className="flex-1 py-2.5 bg-[#C6933A] hover:bg-[#B3812D] text-[#0F213E] font-extrabold text-xs rounded-xl cursor-pointer transition flex items-center justify-center gap-1.5 shadow-sm active:scale-95"
              >
                <ImageIcon className="h-4 w-4" />
                ছবি ডাউনলোড (PNG)
              </button>

              <button
                type="button"
                onClick={() => setIsStatementPreviewOpen(false)}
                className="w-24 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl cursor-pointer transition border border-slate-200"
              >
                বাতিল
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Floating Posting Transaction Modal popup */}
      {isPostingModalOpen && selectedMember && (
        <div className="fixed inset-0 bg-[#091428]/60 backdrop-blur-xs flex items-center justify-center z-[60] p-4">
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-2xl shadow-2xl border border-[#E2E7F0] max-w-md w-full max-h-[90dvh] overflow-y-auto p-5 sm:p-6 space-y-4 relative"
          >
            <div className="flex justify-between items-center border-b border-slate-100 pb-2.5">
              <h3 className="font-bold text-sm text-[#0F213E] flex items-center gap-1.5">
                <PlusCircle className="h-5 w-5 text-[#C6933A]" />
                লেনদেন পোস্টিং ({selectedMember.name})
              </h3>
              <button
                type="button"
                onClick={() => setIsPostingModalOpen(false)}
                className="text-slate-600 hover:text-[#0F213E] px-2.5 py-1 text-xs font-bold rounded-lg bg-slate-100 cursor-pointer"
              >
                বন্ধ করুন
              </button>
            </div>

            <form onSubmit={handlePostDeposit} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">লেনদেন ক্যাটাগরি *</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPostingCategory('deposit')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                      postingCategory === 'deposit'
                        ? 'bg-[#0F213E] border-[#0F213E] text-[#D8A24A] shadow-sm font-black'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    আমানত / সঞ্চয়
                  </button>
                  <button
                    type="button"
                    onClick={() => setPostingCategory('loan')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                      postingCategory === 'loan'
                        ? 'bg-[#C6933A] border-[#C6933A] text-[#0F213E] shadow-sm font-black'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    এককালীন ঋণ
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">লেনদেনের ধরন *</label>
                  {postingCategory === 'deposit' ? (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setDepType('deposit')}
                        className={`py-2 px-2.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                          depType === 'deposit'
                            ? 'bg-emerald-700 border-emerald-800 text-white shadow-sm'
                            : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                        }`}
                      >
                        সঞ্চয় জমা (+)
                      </button>
                      <button
                        type="button"
                        onClick={() => setDepType('return')}
                        className={`py-2 px-2.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                          depType === 'return'
                            ? 'bg-red-600 border-red-700 text-white shadow-sm'
                            : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                        }`}
                      >
                        সঞ্চয় ফেরত (-)
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setLoanType('give')}
                        className={`py-2 px-2 rounded-xl text-[11px] font-bold transition-all border cursor-pointer ${
                          loanType === 'give'
                            ? 'bg-red-600 border-red-700 text-white shadow-sm'
                            : 'bg-red-50 text-red-800 border-red-200 hover:bg-red-100'
                        }`}
                      >
                        এককালীন ঋণ প্রদান (-)
                      </button>
                      <button
                        type="button"
                        onClick={() => setLoanType('receive')}
                        className={`py-2 px-2 rounded-xl text-[11px] font-bold transition-all border cursor-pointer ${
                          loanType === 'receive'
                            ? 'bg-emerald-700 border-emerald-800 text-white shadow-sm'
                            : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                        }`}
                      >
                        ঋণ ফেরত পরিশোধ (+)
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">টাকার পরিমাণ (টাকা) *</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    placeholder="উদাঃ ৫০০০"
                    value={depAmount}
                    onChange={(e) => setDepAmount(cleanAndConvertDigits(e.target.value))}
                    className="w-full text-xs font-sans px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0F213E] bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">তারিখ *</label>
                  <input
                    type="date"
                    required
                    value={depDate}
                    onChange={(e) => setDepDate(e.target.value)}
                    className="w-full text-xs font-sans px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0F213E] bg-slate-50"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">হিসাব বিভাজন ক্যাটাগরি *</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setDepPeriod('since_12_march')}
                      className={`py-2 px-2.5 rounded-xl text-xs font-semibold transition-all border flex flex-col items-center justify-center cursor-pointer ${
                        depPeriod === 'since_12_march'
                          ? 'bg-[#FDF8EC] border-[#C6933A] text-[#0F213E] font-bold'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      <span className="text-[10px] leading-tight">{activePeriodLabels.sinceShort}</span>
                      <span className="text-[8px] opacity-80 leading-tight">{activePeriodLabels.sinceDesc}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDepPeriod('prior')}
                      className={`py-2 px-2.5 rounded-xl text-xs font-semibold transition-all border flex flex-col items-center justify-center cursor-pointer ${
                        depPeriod === 'prior'
                          ? 'bg-[#FDF8EC] border-[#C6933A] text-[#0F213E] font-bold'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      <span className="text-[10px] leading-tight">{activePeriodLabels.priorShort}</span>
                      <span className="text-[8px] opacity-80 leading-tight">{activePeriodLabels.priorDesc}</span>
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">সংক্ষিপ্ত বিবরণ/নোট</label>
                <input
                  type="text"
                  placeholder={
                    postingCategory === 'deposit'
                      ? 'উদাঃ মাসিক সঞ্চয় জমা'
                      : loanType === 'give'
                      ? 'উদাঃ এককালীন ঋণ প্রদান'
                      : 'উদাঃ এককালীন ঋণ ফেরত পরিশোধ'
                  }
                  value={depNote}
                  onChange={(e) => setDepNote(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0F213E] bg-slate-50"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsPostingModalOpen(false)}
                  className="w-1/3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs border border-slate-300 cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-[#0F213E] hover:bg-[#1A3561] font-bold text-white text-xs shadow flex items-center justify-center gap-2 cursor-pointer"
                >
                  পোস্টিং নিশ্চিত করুন
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Conditionally render screens depending on viewMode state */}
      <AnimatePresence mode="wait">
        {viewMode === 'profile' && selectedMember ? (
          renderProfileFullScreen()
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6"
          >
            {/* Left Section: Member Register & Search (5 Columns on Large screens) */}
            <div className={`${isAdmin ? 'lg:col-span-5' : 'lg:col-span-12 lg:max-w-3xl lg:mx-auto'} space-y-3 w-full`}>
              <div className="flex items-center justify-between gap-3 bg-white border border-[#E2E7F0] p-2.5 rounded-xl shadow-2xs">
                <div className="flex items-center gap-1.5 text-[#0F213E] font-bold text-[11px]">
                  <Calendar className="h-3.5 w-3.5 text-[#C6933A] shrink-0" />
                  <span>সময়কাল:</span>
                  <span className="bg-[#FDF8EC] text-[#0F213E] border border-[#C6933A]/50 px-2 py-0.5 rounded-md text-[10px] font-black">
                    {selectedPeriod === 'all' ? activePeriodLabels.allShort : selectedPeriod === 'prior' ? activePeriodLabels.priorShort : activePeriodLabels.sinceShort}
                  </span>
                </div>

                {isAdmin && !isRegisterFormOpen && (
                  <button
                    type="button"
                    onClick={() => setIsRegisterFormOpen(true)}
                    className="py-1.5 px-3 rounded-xl bg-[#0F213E] hover:bg-[#1A3561] text-white font-extrabold text-[11px] transition-all flex items-center gap-1 cursor-pointer shadow-xs"
                  >
                    <UserPlus className="h-3.5 w-3.5 text-[#D8A24A]" />
                    <span>+ সদস্য</span>
                  </button>
                )}
              </div>

              {isAdmin && isRegisterFormOpen && (
                <div className="bg-white rounded-2xl shadow-md border border-[#E2E7F0] p-4">
                  <div className="flex items-center justify-between mb-3 border-b border-slate-100 pb-2">
                    <h3 className="text-xs font-bold text-[#0F213E] flex items-center gap-1.5">
                      <UserPlus className="h-4 w-4 text-[#C6933A]" />
                      নতুন সদস্য নিবন্ধন
                    </h3>
                    <button
                      type="button"
                      onClick={() => setIsRegisterFormOpen(false)}
                      className="text-[11px] text-red-600 hover:text-red-800 font-bold px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 transition-all cursor-pointer"
                    >
                      বাতিল
                    </button>
                  </div>
                  <form onSubmit={handleRegisterMember} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[11px] font-semibold text-slate-700 block mb-1">সদস্য আইডি (ID) *</label>
                        <input
                          type="text"
                          required
                          placeholder="উদাঃ 1006"
                          value={newMemberId}
                          onChange={(e) => setNewMemberId(cleanAndConvertId(e.target.value))}
                          className="w-full text-xs font-sans px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0F213E] bg-white"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-slate-700 block mb-1">সদস্যের নাম *</label>
                        <input
                          type="text"
                          required
                          placeholder="উদাঃ মোঃ শামীম হোসেন"
                          value={newMemberName}
                          onChange={(e) => setNewMemberName(e.target.value)}
                          className="w-full text-xs px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0F213E] bg-white"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[11px] font-semibold text-slate-700 block mb-1">মোবাইল নাম্বার *</label>
                        <input
                          type="tel"
                          required
                          placeholder="উদাঃ 017XXXXXXXX"
                          value={newMemberMobile}
                          onChange={(e) => setNewMemberMobile(cleanAndConvertId(e.target.value))}
                          className="w-full text-xs font-sans px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0F213E] bg-white"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-slate-700 block mb-1">ঠিকানা</label>
                        <input
                          type="text"
                          placeholder="উদাঃ ছৈলা গ্রাম"
                          value={newMemberAddress}
                          onChange={(e) => setNewMemberAddress(e.target.value)}
                          className="w-full text-xs px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0F213E] bg-white"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="w-full text-xs py-2.5 px-3 rounded-xl bg-[#0F213E] text-white font-bold hover:bg-[#1A3561] transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <PlusCircle className="h-4 w-4 text-[#D8A24A]" />
                      নিবন্ধন সম্পন্ন করুন
                    </button>
                  </form>
                </div>
              )}

              {/* Member Search / Selector Widget */}
              <div className="bg-white rounded-2xl shadow-sm border border-[#E2E7F0] p-3 sm:p-4 flex flex-col lg:h-[780px] h-[540px]">
                <div className="relative mb-3">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                    <Search className="h-4 w-4" />
                  </span>
                  <input
                    type="text"
                    placeholder="আইডি, নাম বা মোবাইল নাম্বার খুঁজুন..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full text-xs pl-9 pr-4 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F213E] bg-white"
                  />
                </div>

                <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 custom-scrollbar">
                  {filteredMembers.length === 0 ? (
                    <div className="text-center py-8 text-slate-500 text-xs">
                      কোন সদস্য পাওয়া যায়নি!
                    </div>
                  ) : (
                    filteredMembers.map((member) => {
                      const isSelected = member.id === selectedMemberId;
                      const memberDeps = deposits.filter(d => d.memberId === member.id);
                      const depSum = memberDeps.filter(d => d.type === 'deposit').reduce((s, i) => s + i.amount, 0);
                      const retSum = memberDeps.filter(d => d.type === 'return').reduce((s, i) => s + i.amount, 0);
                      const bal = depSum - retSum;
                      const mStatus = calculateMemberDepositDueStatus(bal);

                      return (
                        <div
                          key={member.id}
                          onClick={() => {
                            setSelectedMemberId(member.id);
                            if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                              setViewMode('profile');
                            }
                          }}
                          className={`w-full text-left p-2 sm:p-2.5 rounded-xl border transition-all flex items-center justify-between group cursor-pointer ${
                            isSelected
                              ? 'bg-[#0F213E] text-white border-[#C6933A] shadow-sm'
                              : 'bg-white hover:bg-slate-50 border-slate-200'
                          }`}
                          title="সদস্য পাসবই ও প্রোফাইল ওপেন করুন"
                        >
                          <div className="flex-1 flex items-center gap-2.5 text-left min-w-0">
                            {renderAvatar(member, 'h-9 w-9 text-[10px] shrink-0 font-bold')}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <p className={`font-extrabold text-xs uppercase truncate ${isSelected ? 'text-white' : 'text-[#0F213E]'}`}>
                                  {member.name}
                                </p>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedMemberId(member.id);
                                    setViewMode('profile');
                                  }}
                                  className={`text-[9px] px-1.5 py-0.5 rounded border transition-all flex items-center gap-0.5 cursor-pointer shrink-0 font-bold ${
                                    isSelected
                                      ? 'bg-[#C6933A] border-[#D8A24A] text-[#0F213E]'
                                      : 'bg-[#FDF8EC] border-[#C6933A]/40 text-[#0F213E] hover:bg-[#EFECE1]'
                                  }`}
                                >
                                  পাসবই ↗
                                </button>
                              </div>
                              <p className={`text-[10px] font-sans ${isSelected ? 'text-slate-300' : 'text-slate-500'} flex items-center flex-wrap gap-x-1 mt-0.5 leading-none`}>
                                <span>আইডি: <strong>{toBanglaNumber(member.id)}</strong></span>
                                <span>•</span>
                                <span>{member.mobile}</span>
                              </p>
                            </div>
                          </div>

                          <div className="text-right pl-2 select-none border-l border-slate-200/30 shrink-0 min-w-[82px]">
                            <span className={`text-[11px] font-black font-sans block leading-none tabular-nums ${isSelected ? 'text-[#D8A24A]' : 'text-[#0F213E]'}`}>
                              {formatBengaliCurrency(bal)}
                            </span>
                            <span
                              className={`text-[9px] font-bold mt-1 block leading-none tabular-nums ${
                                mStatus.dueAmount > 0
                                  ? isSelected
                                    ? 'text-red-300'
                                    : 'text-red-600'
                                  : isSelected
                                  ? 'text-emerald-300'
                                  : 'text-emerald-700'
                              }`}
                            >
                              {mStatus.monthStatusBadge}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            {/* Right Section: Selected Member Quick Ledger on Desktop */}
            <div className="lg:col-span-7">
              {selectedMember ? (
                <div className="bg-white rounded-2xl shadow-sm border border-[#E2E7F0] p-4 sm:p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {renderAvatar(selectedMember, 'h-11 w-11 text-xs shrink-0 font-bold')}
                      <div className="min-w-0">
                        <h4 className="text-sm font-extrabold text-[#0F213E] truncate">{selectedMember.name}</h4>
                        <p className="text-[11px] text-slate-500 font-sans">
                          সদস্য নং {toBanglaNumber(selectedMember.id)} • সঞ্চয় স্থিতি: <strong className="text-[#0F213E]">{formatBengaliCurrency(memberBalanceAll)}</strong>
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => setIsPostingModalOpen(true)}
                          className="py-2 px-3 rounded-xl bg-[#C6933A] hover:bg-[#B3812D] text-[#0F213E] font-extrabold text-xs cursor-pointer flex items-center gap-1"
                        >
                          <PlusCircle className="h-3.5 w-3.5" />
                          <span>পোস্টিং</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setViewMode('profile')}
                        className="py-2 px-3.5 rounded-xl bg-[#0F213E] hover:bg-[#1A3561] text-white font-bold text-xs cursor-pointer flex items-center gap-1"
                      >
                        <Notebook className="h-3.5 w-3.5 text-[#D8A24A]" />
                        <span>সম্পূর্ণ পাসবই খুলুন ↗</span>
                      </button>
                    </div>
                  </div>

                  {/* Compact Dec 2024 Baseline & Ongoing Monthly Advance/Due Strip */}
                  <div
                    className={`rounded-xl border px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs ${
                      depositDueStatus.dueAmount > 0
                        ? 'border-red-200 bg-red-50/70 text-red-800'
                        : 'border-emerald-200 bg-emerald-50/70 text-emerald-800'
                    }`}
                  >
                    <span className="font-bold">
                      মাসিক আমানত স্ট্যাটাস (ডিসে. ২০২৪ বেইজ ৳৬০,৫০০ + ৳৫০০/মাস):
                    </span>
                    <span className="font-black font-sans tabular-nums">
                      {depositDueStatus.monthStatusBadge}{' '}
                      {depositDueStatus.dueAmount > 0
                        ? `(${formatBengaliCurrency(depositDueStatus.dueAmount)})`
                        : depositDueStatus.advanceAmount > 0
                        ? `(${formatBengaliCurrency(depositDueStatus.advanceAmount)})`
                        : ''}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div className="rounded-xl border border-slate-200 bg-[#F7F5EE]/70 px-3 py-2">
                      <span className="text-[10px] font-bold text-slate-500 block">২০২৪ ডিসে. বেইজ</span>
                      <span className="text-xs font-black text-[#0F213E] font-sans tabular-nums">
                        {formatBengaliCurrency(depositDueStatus.baseTarget)}
                      </span>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-[#F7F5EE]/70 px-3 py-2">
                      <span className="text-[10px] font-bold text-slate-500 block">
                        চলমান ({toBanglaNumber(depositDueStatus.ongoingMonths)} মাস × ৳৫০০)
                      </span>
                      <span className="text-xs font-black text-[#0F213E] font-sans tabular-nums">
                        {formatBengaliCurrency(depositDueStatus.ongoingExpected)}
                      </span>
                    </div>
                    <div className="rounded-xl border border-[#C6933A]/40 bg-[#FDF8EC] px-3 py-2">
                      <span className="text-[10px] font-bold text-[#8C6219] block">এ পর্যন্ত নির্ধারিত</span>
                      <span className="text-xs font-black text-[#9A6E1C] font-sans tabular-nums">
                        {formatBengaliCurrency(depositDueStatus.totalExpectedTillNow)}
                      </span>
                    </div>
                    <div
                      className={`rounded-xl border px-3 py-2 ${
                        depositDueStatus.dueAmount > 0
                          ? 'border-red-200 bg-red-50/80'
                          : 'border-emerald-200 bg-emerald-50/80'
                      }`}
                    >
                      <span
                        className={`text-[10px] font-bold block ${
                          depositDueStatus.dueAmount > 0 ? 'text-red-700' : 'text-emerald-700'
                        }`}
                      >
                        {depositDueStatus.dueAmount > 0
                          ? 'মাস বকেয়া'
                          : depositDueStatus.advanceAmount > 0
                          ? 'মাস অগ্রিম'
                          : 'আমানত স্থিতি'}
                      </span>
                      <span
                        className={`text-xs font-black font-sans tabular-nums ${
                          depositDueStatus.dueAmount > 0 ? 'text-red-700' : 'text-emerald-800'
                        }`}
                      >
                        {depositDueStatus.monthStatusBadge}
                      </span>
                    </div>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-[#CBD5E1]">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#0F213E] text-[10.5px] text-white">
                          <th className="py-2.5 px-3">তারিখ</th>
                          <th className="py-2.5 px-3">বিবরণ / নোট</th>
                          <th className="py-2.5 px-3 text-center">সময়কাল</th>
                          <th className="py-2.5 px-3 text-right">জমা (+)</th>
                          <th className="py-2.5 px-3 text-right">ফেরত (-)</th>
                          {isAdmin && <th className="py-2.5 px-3 text-right">অ্যাকশন</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs">
                        {selectedMemberDeposits.length === 0 ? (
                          <tr>
                            <td colSpan={isAdmin ? 6 : 5} className="py-8 text-center text-slate-400 text-xs italic">
                              এই মেম্বারের ফিল্টার মেয়াদে কোনো আমানত লেনদেনের হিসাব মেলেনি!
                            </td>
                          </tr>
                        ) : (
                          selectedMemberDeposits
                            .slice()
                            .sort((a, b) => b.date.localeCompare(a.date))
                            .map((d) => (
                              <tr key={d.id} className="hover:bg-[#F3F6FA] transition-all">
                                <td className="py-2.5 px-3 font-sans text-[11px] font-medium text-slate-600 whitespace-nowrap">{toBanglaNumber(d.date)}</td>
                                <td className="py-2.5 px-3 max-w-[160px] truncate font-medium text-[#0F213E]">{d.note}</td>
                                <td className="py-2.5 px-3 text-center">
                                  <span className={`inline-block text-[9.5px] px-2 py-0.5 rounded-full font-bold ${
                                    d.period === 'since_12_march'
                                      ? 'bg-[#FDF8EC] text-[#8C6219] border border-[#C6933A]/40'
                                      : 'bg-slate-100 text-slate-700'
                                  }`}>
                                    {d.period === 'since_12_march' ? activePeriodLabels.sinceShort : activePeriodLabels.priorShort}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-right font-bold text-emerald-700 font-sans whitespace-nowrap">
                                  {d.type === 'deposit' ? formatBengaliCurrency(d.amount) : '—'}
                                </td>
                                <td className="py-2.5 px-3 text-right font-bold text-red-600 font-sans whitespace-nowrap">
                                  {d.type === 'return' ? formatBengaliCurrency(d.amount) : '—'}
                                </td>
                                {isAdmin && (
                                  <td className="py-2.5 px-3 text-right space-x-1 whitespace-nowrap">
                                    <button
                                      type="button"
                                      onClick={() => handleStartEditDeposit(d)}
                                      className="p-1.5 inline-flex items-center justify-center rounded-lg bg-slate-100 hover:bg-[#FDF8EC] text-[#0F213E] transition cursor-pointer"
                                      title="সম্পাদনা"
                                    >
                                      <Edit className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setDeleteDepositItem(d)}
                                      className="p-1.5 inline-flex items-center justify-center rounded-lg bg-red-50 hover:bg-red-100 text-red-600 transition cursor-pointer"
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
                    </table>
                  </div>
                </div>
              ) : (
                <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl p-12 text-center text-slate-500 h-[500px] flex flex-col justify-center items-center">
                  <User className="h-14 w-14 text-slate-300 mb-3" />
                  <p className="font-bold text-slate-700 text-md">কোনো সদস্য নির্বাচিত নেই!</p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Member DELETE confirmation dialog modal */}
      <AnimatePresence>
        {isDeleteConfirmOpen && selectedMember && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-6 shadow-2xl border border-red-100 space-y-4"
            >
              <div className="flex items-center gap-3 text-red-700 pb-2 border-b border-slate-100">
                <Trash2 className="h-6 w-6" />
                <h3 className="text-md font-extrabold">সদস্য ডিলিট নিশ্চিতকরণ</h3>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed font-semibold">
                আপনি কি নিশ্চিতভাবে সদস্য <span className="text-[#0F213E] font-black">"{selectedMember.name}"</span> কে চিরতরে মুছে ফেলতে চান? এতে উনার সমস্ত পূর্বের ও বর্তমান আমানত ও ঋণের খতিয়ান চিরতরে বিলুপ্ত হয়ে যাবে।
              </p>

              <div className="bg-red-50 border border-red-200 p-3 rounded-xl text-[10.5px] text-red-900 leading-normal font-bold">
                সতর্কতা: এই অপারেশনটি সম্পাদন করার পর তা আর পূর্বাবস্থায় ফিরিয়ে নেওয়া সম্ভব নয়।
              </div>

              <div className="flex items-center gap-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setIsDeleteConfirmOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition cursor-pointer"
                >
                  বাতিল করুন
                </button>
                <button
                  type="button"
                  onClick={handleDeleteMemberConfirm}
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-extrabold rounded-xl text-xs transition cursor-pointer shadow-md"
                >
                  নিশ্চিত মুছুন
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Deposit Transaction EDIT Modal */}
      <AnimatePresence>
        {editingDeposit && (
          <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <div className="fixed inset-0 cursor-pointer" onClick={() => setEditingDeposit(null)} />
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 15 }}
              className="relative bg-white rounded-2xl border border-[#E2E7F0] shadow-2xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-6 z-10 font-sans"
            >
              <div className="pb-3 border-b border-slate-100 flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Edit className="h-5 w-5 text-[#C6933A]" />
                  <h3 className="text-sm font-extrabold text-[#0F213E]">আমানতের তথ্য সংশোধন</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingDeposit(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-[#0F213E] transition cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleSaveEditDeposit} className="space-y-4 text-xs font-semibold text-[#0F213E]">
                <div>
                  <label className="text-slate-600 font-bold block mb-1">লেনদেনের ধরন *</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setEditDepType('deposit')}
                      className={`py-2 px-3 rounded-xl text-xs font-bold transition border cursor-pointer ${
                        editDepType === 'deposit'
                          ? 'bg-emerald-700 border-emerald-800 text-white shadow-sm'
                          : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                      }`}
                    >
                      সঞ্চয় জমা (+)
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditDepType('return')}
                      className={`py-2 px-3 rounded-xl text-xs font-bold transition border cursor-pointer ${
                        editDepType === 'return'
                          ? 'bg-red-600 border-red-700 text-white shadow-sm'
                          : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                      }`}
                    >
                      সঞ্চয় ফেরত (-)
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-slate-600 font-bold block mb-1">টাকার পরিমাণ *</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      value={editDepAmount}
                      onChange={(e) => setEditDepAmount(cleanAndConvertDigits(e.target.value))}
                      className="w-full text-xs font-sans p-2.5 rounded-xl border border-slate-300 font-bold focus:ring-2 focus:ring-[#0F213E] outline-none bg-white"
                    />
                  </div>

                  <div>
                    <label className="text-slate-600 font-bold block mb-1">লেনদেনের তারিখ *</label>
                    <input
                      type="date"
                      required
                      value={editDepDate}
                      onChange={(e) => setEditDepDate(e.target.value)}
                      className="w-full text-xs font-sans p-2.5 rounded-xl border border-slate-300 font-bold focus:ring-2 focus:ring-[#0F213E] outline-none bg-slate-50"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-slate-600 font-bold block mb-1">হিসাব বিভাজন ক্যাটাগরি *</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setEditDepPeriod('since_12_march')}
                      className={`py-2 px-2.5 rounded-xl text-xs font-semibold border flex flex-col items-center justify-center cursor-pointer ${
                        editDepPeriod === 'since_12_march'
                          ? 'bg-[#FDF8EC] border-[#C6933A] text-[#0F213E] font-bold'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      <span className="text-[10px] leading-tight">{activePeriodLabels.sinceShort}</span>
                      <span className="text-[8px] opacity-80 leading-tight">{activePeriodLabels.sinceDesc}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditDepPeriod('prior')}
                      className={`py-2 px-2.5 rounded-xl text-xs font-semibold border flex flex-col items-center justify-center cursor-pointer ${
                        editDepPeriod === 'prior'
                          ? 'bg-[#FDF8EC] border-[#C6933A] text-[#0F213E] font-bold'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      <span className="text-[10px] leading-tight">{activePeriodLabels.priorShort}</span>
                      <span className="text-[8px] opacity-80 leading-tight">{activePeriodLabels.priorDesc}</span>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-slate-600 font-bold block mb-1">সংক্ষিপ্ত নোট বিবরণী</label>
                  <textarea
                    value={editDepNote}
                    onChange={(e) => setEditDepNote(e.target.value)}
                    rows={2}
                    className="w-full text-xs p-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#0F213E] outline-none bg-white"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setEditingDeposit(null)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition cursor-pointer"
                  >
                    বাতিল করুন
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#0F213E] hover:bg-[#1A3561] text-white rounded-xl transition cursor-pointer shadow-md"
                  >
                    হালনাগাদ করুন
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Deposit Transaction DELETE confirmation dialog modal */}
      <AnimatePresence>
        {deleteDepositItem && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl max-w-sm w-full max-h-[90dvh] overflow-y-auto p-6 shadow-2xl border border-red-100 space-y-4 font-sans"
            >
              <div className="flex items-center gap-3 text-red-700 pb-2 border-b border-slate-100">
                <Trash2 className="h-5 w-5" />
                <h3 className="text-sm font-extrabold text-[#0F213E]">আমানত ডিলিট নিশ্চিতকরণ</h3>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed font-semibold">
                আপনি কি আদায়ের রেকর্ড তারিখ <span className="text-[#0F213E] font-bold">{toBanglaNumber(deleteDepositItem.date)}</span> এবং টাকার পরিমাণ <span className="text-red-600 font-extrabold">{formatBengaliCurrency(deleteDepositItem.amount)}</span> এর আমানত লেনদেন বিবরণীটি চিরতরে মুছে ফেলতে চান?
              </p>

              <div className="flex items-center gap-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setDeleteDepositItem(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-[11px] transition cursor-pointer"
                >
                  বাতিল করুন
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteDeposit}
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-extrabold rounded-xl text-[11px] transition cursor-pointer shadow-md"
                >
                  নিশ্চিত মুছুন
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
