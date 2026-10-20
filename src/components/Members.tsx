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
  Trash2,
  Image as ImageIcon,
  Coins,
  Upload,
  Download,
  Edit,
  X
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { Member, DepositTransaction, LoanTransaction, IncomeTransaction, ExpenseTransaction, PeriodType } from '../types';
import { formatBengaliCurrency, toBanglaNumber, calculateSummary, getAppLanguage, getDigitalIdForMember, downloadElementAsImage } from '../utils';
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
  setActiveTab?: (tab: 'dashboard' | 'members' | 'loans' | 'transactions' | 'bank' | 'reports') => void;
  userRole?: 'admin' | 'member' | null;
}

const PRESET_GRADIENTS = [
  { id: 'g-emerald', name: 'শ্যামল বাংলা', class: 'from-emerald-600 to-green-900 text-white' },
  { id: 'g-gold', name: 'সোহরাওয়ার্দী গোল্ড', class: 'from-amber-500 to-amber-700 text-white' },
  { id: 'g-teal', name: 'যমুনা নীল', class: 'from-teal-600 to-cyan-950 text-white' },
  { id: 'g-crimson', name: 'অগ্নিবীণা', class: 'from-rose-600 to-red-950 text-white' },
  { id: 'g-purple', name: 'পার্পল ভেলভেট', class: 'from-purple-600 to-indigo-950 text-white' },
  { id: 'g-slate', name: 'স্লেট মেটাল', class: 'from-slate-600 to-zinc-900 text-white' }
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
  setActiveTab,
  userRole
}: MembersProps) {
  // Local UI State
  const isAdmin = userRole ? userRole === 'admin' : (typeof window !== 'undefined' && localStorage.getItem('sh_user_role') === 'admin');

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(members[0]?.id || null);
  const [viewMode, setViewMode] = useState<'split' | 'profile'>('split');
  
  // Tab within full profile view
  const [activeProfileTab, setActiveProfileTab] = useState<'passbook' | 'loans' | 'posting' | 'idcard'>('passbook');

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

  // Calculate dynamic member loans
  const selectedMemberLoans = loans.filter(l => l.memberId === selectedMemberId);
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

  // Proportional Profit calculation: (member deposit / association total deposits) * association net profit
  const currentMemberDeposit = selectedPeriod === 'all' ? memberBalanceAll : memberBalance;
  const associationSummary = calculateSummary(selectedPeriod, deposits, loans, incomes, expenses, []);
  const associationDeposits = associationSummary.netDeposits; // Net deposits = total deposits - total returns
  const associationNetProfit = associationSummary.netProfit;

  const proportionalProfit = (associationDeposits > 0 && currentMemberDeposit > 0)
    ? (currentMemberDeposit / associationDeposits) * associationNetProfit
    : 0;

  const roundedProfit = Math.round((proportionalProfit + Number.EPSILON) * 100) / 100;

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
        note: depNote.trim() || (loanType === 'give' ? 'সমিতি হতে ঋণ প্রদান' : 'ঋণের কিস্তি বা আংশিক আদায়')
      });

      // Reset fields
      setDepAmount('');
      setDepNote('');
      setIsPostingModalOpen(false);
      triggerNotification(loanType === 'give' ? 'ঋণ প্রদান সফলভাবে পোস্টিং হয়েছে!' : 'ঋণ ফেরত আদায় সফলভাবে পোস্টিং হয়েছে!', 'success');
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
    const gradId = member.avatarUrl || 'g-emerald';
    const preset = PRESET_GRADIENTS.find(p => p.id === gradId) || PRESET_GRADIENTS[0];

    if (isGradient) {
      return (
        <div className={`rounded-xl flex items-center justify-center shrink-0 shadow-inner gradient-radial bg-gradient-to-br ${preset.class} ${sizeClass}`}>
          {getInitials(member.name)}
        </div>
      );
    } else {
      return (
        <img 
          src={member.avatarUrl} 
          alt={member.name}
          referrerPolicy="no-referrer"
          className={`rounded-xl object-cover shrink-0 border border-emerald-100 shadow-md ${sizeClass}`}
        />
      );
    }
  };

  // Full Screen Member Profile Panel View layout
  const renderProfileFullScreen = () => {
    if (!selectedMember) return null;

    return (
      <motion.div 
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -20 }}
        className="space-y-6"
      >
        {/* Profile Back and Header Action Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-emerald-900/10 pb-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                setViewMode('split');
                setIsEditingProfile(false);
              }}
              className="p-2 bg-white hover:bg-emerald-50 text-emerald-800 rounded-xl border border-emerald-200/80 transition shadow-xs cursor-pointer flex items-center gap-1 text-xs font-bold"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>তালিকায় ফিরুন</span>
            </button>
            <div className="h-6 w-[1px] bg-emerald-200 hidden sm:block"></div>
            <div>
              <h2 className="text-md sm:text-lg font-extrabold text-emerald-950 flex items-center gap-2">
                <Award className="h-5 w-5 text-amber-500" />
                সদস্য খতিয়ান পাসবই ও প্রোফাইল
              </h2>
              <p className="text-[10px] text-stone-500 font-sans leading-none mt-1">
                আইডি: {toBanglaNumber(selectedMember.id)} | নাম: {selectedMember.name}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <button
                onClick={() => setIsPostingModalOpen(true)}
                className="py-2 px-3 sm:px-4 rounded-lg text-xs font-extrabold bg-emerald-700 hover:bg-emerald-800 text-white border border-emerald-900 transition-all cursor-pointer flex items-center gap-1.5 shadow-md active:scale-95 shrink-0"
              >
                <PlusCircle className="h-4.5 w-4.5 text-amber-300" />
                <span>লেনদেন পোস্টিং</span>
              </button>
            )}

            <button
              onClick={() => setIsCardPreviewOpen(true)}
              className="py-2 px-3 rounded-lg text-xs font-bold bg-amber-500 text-stone-950 border border-amber-600 hover:bg-amber-400 transition cursor-pointer flex items-center gap-1.5 shadow-sm"
            >
              <CreditCard className="h-4.5 w-4.5" />
              <span>ডিজিটাল আইডি কার্ড</span>
            </button>
            
            <button
              onClick={() => setIsStatementPreviewOpen(true)}
              className="py-2 px-3 rounded-lg text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white border border-amber-700 hover:shadow-md transition-all cursor-pointer flex items-center gap-1.5 shadow-sm active:scale-95 shrink-0"
            >
              <Printer className="h-4 w-4 text-emerald-100" />
              <span>পিডিএফ ও প্রিন্ট স্টেটমেন্ট</span>
            </button>
          </div>
        </div>

        {/* Profile Main Visual Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* Left Column (Personal Dossier) - lg:col-span-4 */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* Identity Photo & Control Card */}
            <div className="bg-white rounded-2xl shadow-md border border-emerald-100 overflow-hidden relative">
              <div className="h-16 bg-gradient-to-r from-emerald-800 to-green-950"></div>
              
              <div className="p-5 flex flex-col items-center -mt-10 relative z-10">
                {/* Photo Display slot */}
                <div className="relative group">
                  {renderAvatar(selectedMember, "h-28 w-28 border-4 border-white shadow-xl rounded-2xl")}
                  
                  {/* Small round color swatches in the top-left corner of the avatar if there's no custom photo */}
                  {(!selectedMember.avatarUrl || selectedMember.avatarUrl.startsWith('g-')) && (
                    <div className="absolute top-1.5 left-1.5 flex flex-col gap-1.5 bg-white/95 backdrop-blur-md p-1 rounded-xl shadow-md border border-stone-100 z-20">
                      {PRESET_GRADIENTS.map((p) => {
                        const isSelected = selectedMember.avatarUrl === p.id || (!selectedMember.avatarUrl && p.id === 'g-emerald');
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => handleSetPresetGradient(p.id)}
                            className={`w-3.5 h-3.5 rounded-full bg-gradient-to-br ${p.class} border transition-all cursor-pointer hover:scale-125 focus:outline-hidden ${
                              isSelected ? 'border-amber-500 scale-110 ring-2 ring-amber-400' : 'border-stone-300'
                            }`}
                            title={p.name}
                          />
                        );
                      })}
                    </div>
                  )}

                  {/* Photo Edit upload Floating Camera Button */}
                  {isAdmin && (
                    <>
                      <label 
                        htmlFor="photo-upload-input" 
                        className="absolute -bottom-1 -right-1 p-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-full border-2 border-white shadow-lg cursor-pointer transition flex items-center justify-center z-20"
                        title="ছবি পরিবর্তন করুন"
                      >
                        <Camera className="h-4 w-4 text-amber-300" />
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

                <div className="text-center mt-3.5">
                  <span className="text-[10px] bg-emerald-950/10 text-emerald-900 py-1 px-3 rounded-full font-bold font-sans">
                    নিবন্ধিত সম্মানিত সদস্য
                  </span>
                  <p className="font-extrabold text-md md:text-lg text-emerald-950 mt-1.5 uppercase tracking-wide">
                    {selectedMember.name}
                  </p>
                  <p className="text-xs text-stone-500 font-sans mt-0.5">
                    ID: {toBanglaNumber(selectedMember.id)}
                  </p>
                </div>
              </div>
            </div>

            {/* Editable Profile Information Block */}
            <div className="bg-white rounded-xl shadow-md border border-emerald-100 p-5">
              <div className="flex items-center justify-between border-b border-stone-100 pb-2 mb-4">
                <h3 className="text-xs font-bold text-emerald-950 uppercase tracking-wider flex items-center gap-1">
                  <User className="h-4 w-4 text-emerald-600" />
                  সদস্যের ব্যক্তিগত পরিচিতি
                </h3>
                
                {isAdmin && (!isEditingProfile ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={handleStartEditProfile}
                      className="text-[10px] bg-emerald-50 hover:bg-emerald-150/80 px-2.5 py-1 text-emerald-700 font-bold rounded-md border border-emerald-200 transition cursor-pointer"
                    >
                      সংশোধন
                    </button>
                    <button
                      onClick={() => setIsDeleteConfirmOpen(true)}
                      className="text-[10px] bg-red-50 hover:bg-red-100 px-2 py-1 text-red-650 font-semibold rounded-md border border-red-250 transition cursor-pointer flex items-center gap-0.5"
                      title="সদস্য চিরতরে মুছে ফেলুন"
                    >
                      <Trash2 className="h-3 w-3 text-red-650 shrink-0" />
                      <span>মুছুন</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={handleSaveProfile}
                      className="text-[10px] bg-emerald-700 hover:bg-emerald-800 px-2 py-1 text-white font-bold rounded-md transition cursor-pointer flex items-center gap-0.5"
                    >
                      <Check className="h-3 w-3" /> সংরক্ষণ
                    </button>
                    <button
                      onClick={() => setIsEditingProfile(false)}
                      className="text-[10px] bg-stone-50 hover:bg-stone-100 px-2 py-1 text-stone-600 font-bold rounded-md border border-stone-200 transition cursor-pointer"
                    >
                      বাতিল
                    </button>
                  </div>
                ))}
              </div>

              {isEditingProfile ? (
                <div className="space-y-3.5 text-xs">
                  <div>
                    <label className="text-xs font-semibold text-gray-700 block mb-1">সদস্যের নাম *</label>
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-700 block mb-1">মোবাইল নাম্বার *</label>
                    <input
                      type="tel"
                      value={editMobile}
                      onChange={(e) => setEditMobile(e.target.value)}
                      className="w-full text-xs font-sans px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-700 block mb-1">ঠিকানা / গ্রাম</label>
                    <input
                      type="text"
                      value={editAddress}
                      onChange={(e) => setEditAddress(e.target.value)}
                      className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3.5 text-xs text-stone-800">
                  <div className="flex items-center justify-between py-1.5 border-b border-stone-100">
                    <span className="text-stone-500 font-semibold">সদস্য আইডি (ID)</span>
                    <span className="font-extrabold text-stone-900 font-sans text-right">{toBanglaNumber(selectedMember.id)}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5 border-b border-stone-100">
                    <span className="text-stone-500 font-semibold">মোবাইল নম্বর</span>
                    <a href={`tel:${selectedMember.mobile}`} className="font-bold text-emerald-700 font-sans hover:underline text-right">{selectedMember.mobile}</a>
                  </div>
                  <div className="flex items-center justify-between py-1.5 border-b border-stone-100">
                    <span className="text-stone-500 font-semibold">গ্রাম / ঠিকানা</span>
                    <span className="font-bold text-stone-900 text-right">{selectedMember.address}</span>
                  </div>
                  {(() => {
                    const priorDeps = deposits.filter(d => d.memberId === selectedMember.id && d.period === 'prior');
                    const totalPriorDep = priorDeps.filter(d => d.type === 'deposit').reduce((s, i) => s + i.amount, 0);
                    const totalPriorRet = priorDeps.filter(d => d.type === 'return').reduce((s, i) => s + i.amount, 0);
                    const balPrior = totalPriorDep - totalPriorRet;
                    return (
                      <div className="flex items-center justify-between py-1.5 border-b border-stone-100 bg-amber-50/55 px-2.5 rounded-lg border border-amber-100">
                        <span className="text-amber-950 font-extrabold">পুরাতন আমানত (পূর্বের হিসাব)</span>
                        <span className="font-black text-amber-900 font-sans text-right">{formatBengaliCurrency(balPrior)}</span>
                      </div>
                    );
                  })()}
                  <div className="flex items-center justify-between py-1.5 border-b border-stone-100">
                    <span className="text-stone-500 font-semibold">নিবন্ধনের তারিখ</span>
                    <span className="font-semibold text-stone-900 font-sans text-right">{toBanglaNumber(selectedMember.createdAt)}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-stone-500 font-semibold">সদস্য ট্র্যাকিং কার্ড</span>
                    <span className="font-bold text-emerald-800 text-[10px] bg-emerald-100 py-0.5 px-2 rounded-full flex items-center gap-1">
                      <ShieldCheck className="h-3 w-3" /> সচল (Active)
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Quick Financial Overview Block */}
            <div className="bg-gradient-to-br from-stone-900 to-emerald-950 text-white rounded-xl shadow-md p-5 border border-stone-850">
              <h4 className="text-xs font-bold text-amber-400 uppercase tracking-widest mb-3 flex items-center gap-1">
                <ShieldCheck className="h-4 w-4" />
                আমানত ও ধার স্থিতি খতিয়ান
              </h4>
              <div className="grid grid-cols-2 gap-3.5">
                <div className="bg-white/5 rounded-lg p-2.5 border border-white/10 text-center">
                  <span className="text-[10px] text-stone-400 block">মোট আমানত আদায়</span>
                  <span className="text-sm font-black text-emerald-400 font-sans block mt-1">
                    {formatBengaliCurrency(memberTotalInflowAll)}
                  </span>
                </div>
                <div className="bg-white/5 rounded-lg p-2.5 border border-white/10 text-center">
                  <span className="text-[10px] text-stone-400 block">মোট আমানত ফেরত</span>
                  <span className="text-sm font-black text-red-400 font-sans block mt-1">
                    {formatBengaliCurrency(memberTotalOutflowAll)}
                  </span>
                </div>
                <div className="bg-white/5 rounded-lg p-2.5 border border-white/10 text-center col-span-2">
                  <span className="text-[10px] text-stone-400 block leading-none">নিট আমানত সঞ্চয় ব্যালেন্স</span>
                  <span className="text-md font-extrabold text-amber-300 font-sans block mt-1.5">
                    {formatBengaliCurrency(memberBalanceAll)}
                  </span>
                </div>

                <div className="bg-amber-500/10 rounded-lg p-3 border border-amber-500/25 text-center col-span-2 mt-1">
                  <span className="text-[10.5px] text-amber-300 font-extrabold block leading-none">
                    {getAppLanguage() === 'en' ? 'Proportional Profit Share' : 'সদস্যের আনুপাতিক লাভ/মুনাফা'}
                  </span>
                  <span className="text-md font-black text-amber-400 font-sans block mt-2">
                    {formatBengaliCurrency(roundedProfit)}
                  </span>
                  <p className="text-[9px] text-stone-400 block mt-1.5 leading-snug font-sans">
                    {getAppLanguage() === 'en' 
                      ? `Formula: (${toBanglaNumber(Math.round(currentMemberDeposit))} / ${toBanglaNumber(Math.round(associationDeposits))}) × Net Profit (${formatBengaliCurrency(Math.round(associationNetProfit))})`
                      : `সূত্র: (${toBanglaNumber(Math.round(currentMemberDeposit))} / ${toBanglaNumber(Math.round(associationDeposits))}) × নিট লভ্যাংশ (${formatBengaliCurrency(Math.round(associationNetProfit))})`
                    }
                  </p>
                </div>
              </div>
            </div>

          </div>

          {/* Right Column (Financial Ledger / Passbook Panels) - lg:col-span-8 */}
          <div className="lg:col-span-8 space-y-6">
            
            {/* Tab Controllers */}
            <div className="bg-white rounded-xl shadow border border-emerald-100 p-2 flex items-center justify-between xs:flex-nowrap overflow-x-auto min-h-[50px]">
              <div className="flex gap-1">
                {[
                  { id: 'passbook', label: 'সঞ্চয় খতিয়ান পাসবই', icon: Notebook },
                  { id: 'loans', label: 'ধার ও ঋণ হিসাব', icon: Coins },
                  ...(isAdmin ? [{ id: 'posting', label: 'নতুন ট্রানজেকশন যোগ', icon: PlusCircle }] : [])
                ].map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeProfileTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveProfileTab(tab.id as any)}
                      className={`text-[11px] font-bold py-2 px-3 sm:px-4 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer border ${
                        isActive 
                          ? 'bg-emerald-900 text-amber-300 border-emerald-950 font-black shadow-inner shadow-black/10' 
                          : 'bg-white hover:bg-stone-50 text-stone-700 border-white hover:border-stone-150'
                      }`}
                    >
                      <Icon className={`h-4 w-4 ${isActive ? 'text-amber-300 animate-pulse' : 'text-stone-400'}`} />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tab Contents: Passbook Storage */}
            {activeProfileTab === 'passbook' && (
              <div className="bg-white rounded-xl shadow border border-emerald-100 p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-150 pb-3">
                  <h4 className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                    <Notebook className="h-4.5 w-4.5 text-emerald-600 animate-spin-slow" />
                    ব্যক্তিগত সঞ্চয় বিবরণী (পাসবই রেজিস্টার)
                  </h4>
                  <div className="text-[10.5px] bg-emerald-50 border border-emerald-150 py-1 px-3 text-emerald-800 rounded-lg font-bold font-sans">
                    আমানত আদায়কৃত ব্যালেন্স: {formatBengaliCurrency(memberBalance)} ({selectedPeriod === 'all' ? 'সব সময়কাল' : selectedPeriod === 'prior' ? 'পূর্বের' : '১২ই মার্চ পর'})
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 text-[10px] text-slate-500 bg-slate-50 uppercase tracking-wider font-semibold">
                        <th className="py-2.5 px-3">লেনদেন তারিখ</th>
                        <th className="py-2.5 px-3">খতিয়ান নোট / বিবরণ</th>
                        <th className="py-2.5 px-3 text-center">হিসাব সময়কাল</th>
                        <th className="py-2.5 px-3 text-right">আদায় (+)</th>
                        <th className="py-2.5 px-3 text-right">ফেরত (-)</th>
                        <th className="py-2.5 px-3 text-right">ঐতিহাসিক ব্যালেন্স স্থিতি</th>
                        {isAdmin && <th className="py-2.5 px-3 text-right animate-fade-in print-hide no-print print:hidden">অ্যাকশন</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs text-stone-850">
                      {selectedMemberDeposits.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-12 text-center text-stone-400 text-xs italic">
                            এই সম্মানিত মেম্বারের নির্বাচিত সময়কালে কোনো খতিয়ান এন্ট্রি মেলেনি!
                          </td>
                        </tr>
                      ) : (
                        // Calculate running balances
                        selectedMemberDeposits
                          .slice()
                          .sort((a,b) => a.date.localeCompare(b.date))
                          .reduce((acc: any[], currentTx, idx) => {
                            const prevBal = idx > 0 ? acc[idx - 1].bal : 0;
                            const currentBal = prevBal + (currentTx.type === 'deposit' ? currentTx.amount : -currentTx.amount);
                            acc.push({ ...currentTx, bal: currentBal });
                            return acc;
                          }, [])
                          .slice()
                          .reverse() // Sort decending by time
                          .map((d, index) => (
                            <tr key={d.id} className="hover:bg-amber-50/25 transition-colors font-sans py-2.5">
                              <td className="py-3 px-3 font-semibold text-[10.5px] text-slate-600">{toBanglaNumber(d.date)}</td>
                              <td className="py-3 px-3 font-sans max-w-[170px] truncate">{d.note}</td>
                              <td className="py-3 px-3 text-center">
                                <span className={`inline-block text-[9px] px-2 py-0.5 rounded-full font-bold shadow-xs ${
                                  d.period === 'since_12_march' 
                                    ? 'bg-amber-100 text-amber-900 border border-amber-200' 
                                    : 'bg-stone-100 text-stone-700 border border-stone-200'
                                }`}>
                                  {d.period === 'since_12_march' ? '১২ মার্চ হতে' : 'পুরাতন হিসাব'}
                                </span>
                              </td>
                              <td className="py-3 px-3 text-right font-bold text-emerald-700 font-sans">
                                {d.type === 'deposit' ? formatBengaliCurrency(d.amount) : '—'}
                              </td>
                              <td className="py-3 px-3 text-right font-bold text-red-600 font-sans">
                                {d.type === 'return' ? formatBengaliCurrency(d.amount) : '—'}
                              </td>
                              <td className="py-3 px-3 text-right font-black text-slate-900 font-sans text-xs bg-slate-50/40">
                                {formatBengaliCurrency(d.bal)}
                              </td>
                              {isAdmin && (
                                <td className="py-3 px-3 text-right scale-95 origin-right space-x-1 whitespace-nowrap animate-fade-in print-hide no-print print:hidden">
                                  <button
                                    type="button"
                                    onClick={() => handleStartEditDeposit(d)}
                                    className="p-1 inline-flex items-center justify-center rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 transition cursor-pointer"
                                    title="সম্পাদনা"
                                  >
                                    <Edit className="h-3 w-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeleteDepositItem(d)}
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
                  </table>
                </div>
              </div>
            )}

            {activeProfileTab === 'loans' && (
              <div className="bg-white rounded-xl shadow border border-emerald-100 p-5 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-100 pb-3">
                  <h4 className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                    <Coins className="h-4.5 w-4.5 text-blue-600" />
                    ব্যক্তিগত ধার বা ঋণ খতিয়ান
                  </h4>

                  <span className={`text-xs font-bold py-1 px-3 rounded-full border ${
                    memberOutstandingLoan > 0 
                      ? 'bg-amber-50 text-amber-900 border-amber-300' 
                      : 'bg-emerald-50 text-emerald-900 border-emerald-300'
                  }`}>
                    {memberOutstandingLoan > 0 
                      ? `বকেয়া ধার স্থিতি: ${formatBengaliCurrency(memberOutstandingLoan)} (ঋণগ্রস্ত)` 
                      : 'সম্পূর্ণ ধারমুক্ত সম্মানিত সদস্য'
                    }
                  </span>
                </div>

                {/* Loan Overview KPIs */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-stone-50 border border-stone-200 rounded-xl p-3.5 text-center">
                    <span className="text-[10px] text-gray-500 block">মোট ধার গ্রহণ</span>
                    <span className="text-md font-bold text-slate-950 font-sans block mt-1">
                      {formatBengaliCurrency(memberTotalLoanGiven)}
                    </span>
                  </div>
                  <div className="bg-stone-50 border border-stone-200 rounded-xl p-3.5 text-center">
                    <span className="text-[10px] text-gray-500 block">মোট পরিশোধ/আদায়</span>
                    <span className="text-md font-bold text-emerald-700 font-sans block mt-1">
                      {formatBengaliCurrency(memberTotalLoanRecovered)}
                    </span>
                  </div>
                  <div className={`rounded-xl p-3.5 text-center border ${
                    memberOutstandingLoan > 0 
                      ? 'bg-amber-50 border-amber-300' 
                      : 'bg-emerald-50 border-emerald-300'
                  }`}>
                    <span className="text-[10px] text-gray-650 block">বর্তমান নেট বকেয়া</span>
                    <span className="text-md font-extrabold text-stone-900 font-sans block mt-1">
                      {formatBengaliCurrency(memberOutstandingLoan)}
                    </span>
                  </div>
                </div>

                {/* Loans Transactions lists */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 text-[10px] text-slate-500 bg-slate-50">
                        <th className="py-2 px-3">লেনদেনের তারিখ</th>
                        <th className="py-2 px-3">ধার বিবরণ / নোট</th>
                        <th className="py-2 px-3 text-center">হিসাব সময়কাল</th>
                        <th className="py-2 px-3 text-right">ধার গ্রহণ (-)</th>
                        <th className="py-2 px-3 text-right">ধার পরিশোধ (+)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {selectedMemberLoans.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-10 text-center text-stone-400 italic font-sans text-xs">
                            এই সদস্যের নামে কোনো ধার/ঋণের লেনদেনের তথ্য পাওয়া যায়নি!
                          </td>
                        </tr>
                      ) : (
                        selectedMemberLoans
                          .slice()
                          .sort((a,b) => b.date.localeCompare(a.date))
                          .map((l) => (
                            <tr key={l.id} className="hover:bg-amber-50/15 transition-colors font-sans py-2">
                              <td className="py-3 px-3 text-[10.5px] font-semibold text-slate-600">{toBanglaNumber(l.date)}</td>
                              <td className="py-3 px-3">{l.note}</td>
                              <td className="py-3 px-3 text-center">
                                <span className={`inline-block text-[9px] px-2 py-0.5 rounded-full font-bold border ${
                                  l.period === 'since_12_march' 
                                    ? 'bg-amber-100 text-amber-900 border-amber-200' 
                                    : 'bg-stone-100 text-stone-700 border-stone-200'
                                }`}>
                                  {l.period === 'since_12_march' ? '১২ মার্চ হতে' : 'পুরাতন'}
                                </span>
                              </td>
                              <td className="py-3 px-3 text-right font-bold text-red-650">
                                {l.type === 'give' ? formatBengaliCurrency(l.amount) : '—'}
                              </td>
                              <td className="py-3 px-3 text-right font-bold text-emerald-700">
                                {l.type === 'receive' ? formatBengaliCurrency(l.amount) : '—'}
                              </td>
                            </tr>
                          ))
                      )}
                    </tbody>
                    {selectedMemberLoans.length > 0 && (
                      <tfoot>
                        <tr className="border-t-2 border-stone-300 font-extrabold bg-stone-100 text-xs text-stone-850">
                          <td colSpan={3} className="py-2.5 px-3 text-right font-bold">সর্বমোট ব্যক্তিগত ধার হিসাব:</td>
                          <td className="py-2.5 px-3 text-right text-red-650 font-bold font-mono">
                            {formatBengaliCurrency(memberTotalLoanGiven)}
                          </td>
                          <td className="py-2.5 px-3 text-right text-emerald-700 font-bold font-mono">
                            {formatBengaliCurrency(memberTotalLoanRecovered)}
                          </td>
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              </div>
            )}

            {/* Tab Contents: Adding Live Post */}
            {activeProfileTab === 'posting' && (
              <div className="bg-white rounded-xl shadow border border-emerald-100 p-8 text-center flex flex-col items-center justify-center space-y-4">
                <div 
                  className="h-14 w-14 rounded-full bg-emerald-50 hover:bg-emerald-100 active:scale-95 flex items-center justify-center text-emerald-700 animate-bounce cursor-pointer transition-all shadow-sm"
                  onClick={() => setIsPostingModalOpen(true)}
                >
                  <PlusCircle className="h-7 w-7 text-emerald-800" />
                </div>
                <div className="max-w-md">
                  <h4 className="text-sm font-extrabold text-stone-900">সহজ লেনদেন পোস্টিং</h4>
                  <p className="text-xs text-stone-500 mt-1">
                    আমানত আদায় বা ক্যাশ ফেরত পোস্টিংয়ের উইন্ডোটি পপআপ ডায়ালগে ওপেন করতে ক্লিক করুন।
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsPostingModalOpen(true)}
                  className="py-2 px-5 rounded-lg bg-emerald-800 hover:bg-emerald-950 font-extrabold text-white text-xs shadow border-b-2 border-emerald-950 transition cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <PlusCircle className="h-4 w-4 text-amber-300" />
                  লেনদেন পোস্টিং উইন্ডো খুলুন
                </button>
              </div>
            )}

          </div>

        </div>
      </motion.div>
    );
  };

  const handlePrintStatement = () => {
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

    // Prior deposits
    const priorDeps = deposits.filter(d => d.memberId === selectedMember.id && d.period === 'prior');
    const totalPriorDep = priorDeps.filter(d => d.type === 'deposit').reduce((sum, item) => sum + item.amount, 0);
    const totalPriorRet = priorDeps.filter(d => d.type === 'return').reduce((sum, item) => sum + item.amount, 0);
    const balPrior = totalPriorDep - totalPriorRet;

    // Deposits running balance sorting
    const sortedDeposits = selectedMemberDeposits
      .slice()
      .sort((a,b) => a.date.localeCompare(b.date));
    let runningBal = 0;
    const depositsWithBal = sortedDeposits.map(d => {
      runningBal += (d.type === 'deposit' ? d.amount : -d.amount);
      return { ...d, bal: runningBal };
    });

    // Loans running balance sorting 
    const sortedLoans = selectedMemberLoans
      .slice()
      .sort((a,b) => a.date.localeCompare(b.date));
    let runningLoan = 0;
    const loansWithBal = sortedLoans.map(l => {
      runningLoan += (l.type === 'give' ? l.amount : -l.amount);
      return { ...l, bal: runningLoan };
    });

    const netSavings = memberBalanceAll;
    const outstandingLoan = memberOutstandingLoan;
    const profitShare = roundedProfit;
    const netWorth = netSavings + profitShare - outstandingLoan;

    const dateStr = new Date().toLocaleDateString('bn-BD', { year: 'numeric', month: 'long', day: 'numeric' });
    const timeStr = new Date().toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' });

    // Build table rows HTML
    const depositRows = depositsWithBal.length === 0 
      ? `<tr><td colspan="5" style="border: 1px solid #ddd; padding: 8px; text-align: center; color: #777; font-style: italic;">কোনো সঞ্চয় বা আমানত খতিয়ান লেনদেন পাওয়া যায়নি</td></tr>`
      : depositsWithBal.map(d => `
        <tr>
          <td style="border: 1px solid #eee; padding: 7px 8px; font-family: sans-serif;">${toBanglaNumber(d.date)}</td>
          <td style="border: 1px solid #eee; padding: 7px 8px;">${d.note}</td>
          <td style="border: 1px solid #eee; padding: 7px 8px; text-align: right; color: #15803d; font-weight: bold; font-family: sans-serif;">${d.type === 'deposit' ? toBanglaNumber(d.amount.toString()) : '—'}</td>
          <td style="border: 1px solid #eee; padding: 7px 8px; text-align: right; color: #b91c1c; font-weight: bold; font-family: sans-serif;">${d.type === 'return' ? toBanglaNumber(d.amount.toString()) : '—'}</td>
          <td style="border: 1px solid #eee; padding: 7px 8px; text-align: right; font-weight: bold; background-color: #fafafa; font-family: sans-serif;">${toBanglaNumber(d.bal.toString())}</td>
        </tr>
      `).join('');

    const loanRows = loansWithBal.length === 0
      ? `<tr><td colspan="5" style="border: 1px solid #ddd; padding: 8px; text-align: center; color: #777; font-style: italic;">কোনো ধারের বা ঋণের লেনদেন পাওয়া যায়নি</td></tr>`
      : loansWithBal.map(l => `
        <tr>
          <td style="border: 1px solid #eee; padding: 7px 8px; font-family: sans-serif;">${toBanglaNumber(l.date)}</td>
          <td style="border: 1px solid #eee; padding: 7px 8px;">${l.note}</td>
          <td style="border: 1px solid #eee; padding: 7px 8px; text-align: right; color: #b91c1c; font-weight: bold; font-family: sans-serif;">${l.type === 'give' ? toBanglaNumber(l.amount.toString()) : '—'}</td>
          <td style="border: 1px solid #eee; padding: 7px 8px; text-align: right; color: #15803d; font-weight: bold; font-family: sans-serif;">${l.type === 'receive' ? toBanglaNumber(l.amount.toString()) : '—'}</td>
          <td style="border: 1px solid #eee; padding: 7px 8px; text-align: right; font-weight: bold; background-color: #fafafa; font-family: sans-serif;">${toBanglaNumber(l.bal.toString())}</td>
        </tr>
      `).join('');

    const content = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>${selectedMember.name} - খতিয়ান বিবরণী</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;600;700&display=swap');
          body {
            font-family: 'Hind Siliguri', 'Siyam Rupali', 'SolaimanLipi', Arial, sans-serif;
            color: #222;
            margin: 0;
            padding: 1.5cm;
            font-size: 11px;
            line-height: 1.4;
          }
          header {
            text-align: center;
            border-bottom: 3.5px double #064e3b;
            padding-bottom: 12px;
            margin-bottom: 18px;
          }
          .title-p1 {
            font-size: 18px;
            font-weight: 700;
            color: #14532d;
            margin: 0;
            letter-spacing: 0.5px;
          }
          .title-p2 {
            font-size: 11px;
            color: #475569;
            margin: 3px 0 6px 0;
            font-weight: 600;
          }
          .badge-report {
            display: inline-block;
            background-color: #f0fdf4;
            color: #166534;
            border: 1px solid #bbf7d0;
            border-radius: 4px;
            padding: 3px 12px;
            font-size: 11px;
            font-weight: 700;
          }
          .section-grid {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 15px;
          }
          .section-grid td {
            border: none;
            padding: 4px 0;
            font-size: 11px;
          }
          .sum-kpi-container {
            display: table;
            width: 100%;
            margin-bottom: 15px;
            border-spacing: 8px;
            margin-left: -8px;
            margin-right: -8px;
          }
          .sum-kpi-card {
            display: table-cell;
            background-color: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 6px;
            padding: 10px;
            text-align: center;
            width: 33.3%;
          }
          .sum-kpi-card.highlight {
            background-color: #ecfdf5;
            border-color: #10b981;
          }
          .kpi-title {
            color: #64748b;
            font-size: 9px;
            font-weight: 600;
            margin-bottom: 3px;
            text-transform: uppercase;
          }
          .kpi-value {
            font-size: 14px;
            font-weight: 700;
            color: #1e293b;
          }
          .kpi-value.green {
            color: #15803d;
          }
          .kpi-value.red {
            color: #b91c1c;
          }
          .kpi-value.gold {
            color: #b45309;
          }
          .net-worth-box {
            background-color: #064e3b;
            color: white;
            border-radius: 6px;
            padding: 10px;
            margin-bottom: 20px;
            display: table;
            width: 100%;
            box-sizing: border-box;
          }
          .net-worth-item {
            display: table-cell;
            width: 50%;
            padding: 0 10px;
            vertical-align: middle;
          }
          .net-worth-item:first-child {
            border-right: 1px solid rgba(255,255,255,0.15);
          }
          .sub-section-title {
            font-size: 11px;
            font-weight: 700;
            color: #0f172a;
            border-bottom: 1.5px solid #0f172a;
            padding-bottom: 2px;
            margin: 15px 0 8px 0;
          }
          table.data-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 15px;
          }
          table.data-table th {
            background-color: #f1f5f9;
            border: 1px solid #cbd5e1;
            padding: 6px 8px;
            font-size: 10px;
            color: #334155;
            font-weight: 700;
          }
          table.data-table td {
            border: 1px solid #e2e8f0;
            padding: 5px 8px;
            font-size: 10px;
            color: #0f172a;
          }
          .signatures-table {
            width: 100%;
            margin-top: 45px;
          }
          .signatures-table td {
            border: none;
            width: 50%;
            text-align: center;
          }
          .sig-line {
            width: 140px;
            border-bottom: 1.2px solid #94a3b8;
            margin: 0 auto 6px auto;
          }
          .sig-title {
            font-size: 10px;
            color: #475569;
          }
          .stamp-box {
            text-align: center;
            font-size: 8px;
            color: #94a3b8;
            margin-top: 30px;
            border-top: 1px dotted #e2e8f0;
            padding-top: 8px;
          }
          @media print {
            body {
              padding: 0.8cm;
            }
          }
        </style>
      </head>
      <body>
        <header>
          <div class="title-p1">অ:ছৈ: শামশুল হুদা(রা:) স্মৃতি সংসদ</div>
          <div class="title-p2">সোনারগাঁও, ধামাইর হাট, রাঙ্গুনিয়া, চট্টগ্রাম।</div>
          <div class="badge-report">সদস্যের সঞ্চয়, ঋণ ও আর্থিক বিবরণী খতিয়ান</div>
        </header>

        <table class="section-grid">
          <tr>
            <td style="width: 12%; font-weight: 600; color: #475569;">সদস্যের নাম:</td>
            <td style="width: 38%; font-weight: 700; color: #0f172a;">${selectedMember.name}</td>
            <td style="width: 12%; font-weight: 600; color: #475569; text-align: right;">সদস্য আইডি:</td>
            <td style="width: 38%; font-weight: 700; color: #0f172a; text-align: right; font-family: sans-serif;">${toBanglaNumber(selectedMember.id)}</td>
          </tr>
          <tr>
            <td style="font-weight: 600; color: #475569;">মোবাইল নম্বর:</td>
            <td style="font-weight: 600; color: #0f172a; font-family: sans-serif;">${selectedMember.mobile}</td>
            <td style="font-weight: 600; color: #475569; text-align: right;">ঠিকানা:</td>
            <td style="font-weight: 700; color: #0f172a; text-align: right;">${selectedMember.address}</td>
          </tr>
          <tr>
            <td style="font-weight: 600; color: #475569;">নিবন্ধন তারিখ:</td>
            <td style="font-weight: 600; color: #0f172a; font-family: sans-serif;">${toBanglaNumber(selectedMember.createdAt)}</td>
            <td style="font-weight: 600; color: #475569; text-align: right;">প্রিন্টের তারিখ:</td>
            <td style="font-weight: 700; color: #0f172a; text-align: right; font-family: sans-serif;">${dateStr} (সময়: ${timeStr})</td>
          </tr>
        </table>

        <div class="sum-kpi-container">
          <div class="sum-kpi-card highlight">
            <div class="kpi-title">মোট নিট আমানত সঞ্চয়</div>
            <div class="kpi-value green">${toBanglaNumber(netSavings.toString())}</div>
          </div>
          <div class="sum-kpi-card">
            <div class="kpi-title">আনুপাতিক নিট লভ্যাংশ</div>
            <div class="kpi-value gold">${toBanglaNumber(profitShare.toString())}</div>
          </div>
          <div class="sum-kpi-card">
            <div class="kpi-title">বকেয়া ঋণ বা ধার স্থিতি</div>
            <div class="kpi-value red">${toBanglaNumber(outstandingLoan.toString())}</div>
          </div>
        </div>

        <div class="net-worth-box">
          <div class="net-worth-item">
            <div style="font-size: 9px; color: #a7f3d0; text-transform: uppercase; font-weight: 600;">হিসাব সময়কাল ফিল্টার</div>
            <div style="font-size: 11px; font-weight: 700; margin-top: 2px;">${selectedPeriod === 'all' ? 'সব সময়কাল (সম্পূর্ণ বিস্তারিত)' : selectedPeriod === 'prior' ? 'পূর্বের পুরাতন হিসাবকাল' : '১২ই মার্চ পর হতে নতুন হিসাবকাল'}</div>
          </div>
          <div class="net-worth-item" style="text-align: right;">
            <div style="font-size: 9px; color: #fde68a; text-transform: uppercase; font-weight: 600;">সদস্যের নিট প্রাপ্যমান (Net Claim Value)</div>
            <div style="font-size: 16px; font-weight: 700; color: #fcd34d; margin-top: 1px;">${toBanglaNumber(netWorth.toString())}</div>
          </div>
        </div>

        <div class="sub-section-title">ক) আমানত সঞ্চয় লেনদেন পাসবই রেজিস্টার</div>
        <table class="data-table">
          <thead>
            <tr>
              <th style="width: 15%">তারিখ</th>
              <th style="width: 45%; text-align: left;">বিবরণ / লেনদেন খতিয়ান নোট</th>
              <th style="width: 13%; text-align: right;">আদায় (+)</th>
              <th style="width: 13%; text-align: right;">ফেরত (-)</th>
              <th style="width: 14%; text-align: right;">স্থিতি ব্যালেন্স</th>
            </tr>
          </thead>
          <tbody>
            ${depositRows}
          </tbody>
        </table>

        <div class="sub-section-title">খ) ধার বা ঋণ উত্তোলন এবং পরিশোধ হিসাব</div>
        <table class="data-table">
          <thead>
            <tr>
              <th style="width: 15%">তারিখ</th>
              <th style="width: 45%; text-align: left;">বিবরণ / ঋণ ট্রানজেকশন নোট</th>
              <th style="width: 13%; text-align: right;">উত্তোলন (+)</th>
              <th style="width: 13%; text-align: right;">পরিশোধ (-)</th>
              <th style="width: 14%; text-align: right;">অবশিষ্ট ঋণ স্থিতি</th>
            </tr>
          </thead>
          <tbody>
            ${loanRows}
          </tbody>
        </table>

        <table class="signatures-table">
          <tr>
            <td>
              <div class="sig-line"></div>
              <div class="sig-title">সম্মানিত সদস্যের স্বাক্ষর</div>
            </td>
            <td>
              <div class="sig-line"></div>
              <div class="sig-title">প্রধান হিসাব রক্ষক / ম্যানেজারের স্বাক্ষর</div>
            </td>
          </tr>
        </table>

        <div class="stamp-box">
          এটি একটি নিয়মতান্ত্রিক ডিজিটালি প্রসেসড খতিয়ান কপি। কোনো হাতে লেখা বা ওভার-রাইটিং ব্যতীত এটি গ্রহণযোগ্য ও সদস্যের নিজস্ব রেকর্ডের অনুকূলে সংরক্ষিত থাকবে।<br>
          মেম্বার সেন্ট্রিক পোর্টাল © ২০২৬ — শামশুল হুদা সামাজিক কল্যাণমূলক তহবিল।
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

      {/* Floating Identity Card Preview Dialog Modal */}
      {isCardPreviewOpen && selectedMember && (
        <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <motion.div 
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-2xl shadow-2xl border max-w-sm w-full p-6 space-y-5 relative"
          >
            <div className="flex justify-between items-center border-b pb-2.5">
              <h3 className="font-bold text-sm text-stone-950 flex items-center gap-1.5">
                <CreditCard className="h-4.5 w-4.5 text-emerald-800" />
                স্মৃতি সংসদ ডিজিটাল সদস্য কার্ড
              </h3>
              <button 
                onClick={() => setIsCardPreviewOpen(false)}
                className="text-stone-500 hover:text-stone-850 px-2 py-1 text-xs font-bold rounded-lg bg-stone-100 cursor-pointer"
              >
                বন্ধ করুন
              </button>
            </div>

            {/* Simulated Credit Card Style ID Card layout */}
            <div id="member-id-card-view" className="w-full aspect-[1.586/1] rounded-2xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-950 p-4 text-white relative flex flex-col justify-between overflow-hidden shadow-2xl border-2 border-amber-300 scale-100">
              {/* Background ambient watermarks logo */}
              <div className="absolute top-0 right-0 -mr-10 -mt-10 h-32 w-32 bg-amber-400 opacity-2 rotate-45 rounded-xl"></div>
              
              {/* Card Header title */}
              <div className="flex justify-between items-start border-b border-white/10 pb-2">
                <div>
                  <h4 className="text-[10px] font-extrabold text-amber-300 leading-tight uppercase font-serif">অ:ছৈ: শামশুল হুদা(রা:)</h4>
                  <p className="text-[7px] text-emerald-200 mt-0.5 tracking-wider font-semibold">শামশুল হুদা(রা:) স্মৃতি সংসদ</p>
                </div>
                <img 
                  src={shmLogo} 
                  alt="Logo" 
                  className="rounded-full h-5 w-5 object-cover shrink-0 bg-amber-400"
                  referrerPolicy="no-referrer"
                />
              </div>

              {/* Card core contents */}
              <div className="flex items-center gap-3 py-1">
                {renderAvatar(selectedMember, "h-14 w-14 object-cover rounded-lg border border-amber-450")}
                <div className="space-y-1">
                  <p className="font-extrabold text-[11px] text-white leading-tight">{selectedMember.name}</p>
                  <p className="text-[7.5px] text-stone-300 leading-tight">
                    ডিজিটাল আইডি নম্বর: <span className="font-extrabold text-amber-300 font-sans tracking-wide bg-stone-900/40 px-1 py-0.5 rounded">{getDigitalIdForMember(selectedMember)}</span>
                  </p>
                  <p className="text-[7.5px] text-stone-300 leading-tight">
                    নিবন্ধিত সদস্য আইডি: <span className="font-semibold text-emerald-200 font-sans">{toBanglaNumber(selectedMember.id)}</span>
                  </p>
                  <p className="text-[7.5px] text-stone-300 leading-tight">
                    মোবাইল: <span className="font-sans text-amber-200 font-medium">{selectedMember.mobile}</span>
                  </p>
                  <p className="text-[7.5px] text-stone-300 leading-tight">
                    ঠিকানা: <span className="font-medium text-amber-200">{selectedMember.address}</span>
                  </p>
                </div>
              </div>

              {/* Card Footer controls inside layout */}
              <div className="flex items-end justify-between border-t border-white/10 pt-2 text-[7px] text-emerald-300">
                <div className="flex flex-col">
                  <span>নিবন্ধন: {toBanglaNumber(selectedMember.createdAt)}</span>
                  <span>status: ACTIVE</span>
                </div>
                <div className="text-right">
                  <span className="font-serif italic font-semibold text-white/50 block">সচিবের স্বাক্ষর</span>
                  <div className="h-2 w-12 bg-transparent border-b border-amber-300/60 inline-block"></div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => window.print()}
                className="w-1/2 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl cursor-pointer transition flex items-center justify-center gap-1 shadow-sm"
              >
                <Printer className="h-4 w-4" />
                আইডি প্রিন্ট করুন
              </button>
              <button
                onClick={() => downloadElementAsImage("member-id-card-view", `সদস্য_আইডি_কার্ড_${selectedMember.name}`)}
                className="w-1/2 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl cursor-pointer transition flex items-center justify-center gap-1 shadow-sm"
              >
                <ImageIcon className="h-4 w-4" />
                ছবি ডাউনলোড (PNG)
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Printable Statement PDF Preview Modal */}
      {isStatementPreviewOpen && selectedMember && (
        <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 overflow-y-auto">
          <motion.div 
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-2xl shadow-2xl border border-emerald-100 max-w-2xl w-full p-6 space-y-5 relative my-8"
          >
            <div className="flex justify-between items-center border-b border-stone-150 pb-3">
              <h3 className="font-extrabold text-sm text-stone-950 flex items-center gap-2">
                <Notebook className="h-5 w-5 text-emerald-800 animate-pulse" />
                <span>সদস্য খতিয়ান বিবরণী পত্র (পিডিএফ ও প্রিন্ট প্রিভিউ)</span>
              </h3>
              <button 
                onClick={() => setIsStatementPreviewOpen(false)}
                className="text-stone-500 hover:text-stone-850 px-3 py-1 text-xs font-bold rounded-lg bg-stone-100 cursor-pointer"
              >
                বন্ধ করুন
              </button>
            </div>

            {/* Simulating the print document view */}
            <div id="member-statement-print-view" className="border border-stone-200 rounded-xl p-5 bg-stone-50/50 space-y-4 max-h-[60vh] overflow-y-auto shadow-inner text-stone-900">
              <div className="flex flex-col items-center text-center border-b border-dashed border-emerald-900/20 pb-4 mb-4">
                <div className="flex items-center justify-center gap-3 mb-2">
                  {shmLogo && (
                    <img 
                      src={shmLogo} 
                      alt="Logo" 
                      className="h-10 w-10 object-contain rounded-lg shrink-0"
                      referrerPolicy="no-referrer"
                    />
                  )}
                  <div className="text-left">
                    <h4 className="font-black text-md text-emerald-990">অধ্যক্ষ ছৈয়দ শামশুল হুদা(রাঃ) স্মৃতি সংসদ</h4>
                    <p className="text-[9px] text-stone-550 font-sans font-bold">সোনারগাঁও, ধামাইর হাট, রাঙ্গুনিয়া, চট্টগ্রাম।</p>
                  </div>
                </div>
                <span className="inline-block mt-1 bg-emerald-50 text-emerald-800 text-[10.5px] px-3 py-1 rounded-md font-bold border border-emerald-250">
                  অফিসিয়াল খতিয়ান ও বার্ষিক হিসাব বিবরণী
                </span>
              </div>

              {/* Personal dossier fields */}
              <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
                <div>
                  <span className="text-stone-500 font-bold">সম্মানিত সদস্য:</span>{' '}
                  <span className="font-extrabold text-stone-900">{selectedMember.name}</span>
                </div>
                <div className="text-right">
                  <span className="text-emerald-800 font-extrabold">ডিজিটাল আইডি নম্বর:</span>{' '}
                  <span className="font-black bg-emerald-900 text-amber-300 border border-emerald-950 px-1.5 py-0.5 rounded font-mono text-[11.5px] ml-1">
                    {getDigitalIdForMember(selectedMember)}
                  </span>
                </div>
                <div>
                  <span className="text-stone-500 font-bold">সদস্য আইডি:</span>{' '}
                  <span className="font-extrabold text-stone-900 font-sans">{toBanglaNumber(selectedMember.id)}</span>
                </div>
                <div className="text-right">
                  <span className="text-stone-500 font-bold">মোবাইল ফোন:</span>{' '}
                  <span className="font-bold text-stone-900 font-sans">{selectedMember.mobile}</span>
                </div>
                <div>
                  <span className="text-stone-500 font-bold">ঠিকানা / গ্রাম:</span>{' '}
                  <span className="font-bold text-stone-900">{selectedMember.address}</span>
                </div>
                <div>
                  <span className="text-stone-500 font-bold">নিবন্ধন তারিখ:</span>{' '}
                  <span className="font-semibold font-sans text-stone-950">{toBanglaNumber(selectedMember.createdAt)}</span>
                </div>
                <div className="text-right">
                  <span className="text-amber-850 font-bold">সময়কাল ফিল্টার:</span>{' '}
                  <span className="font-bold text-amber-900">
                    {selectedPeriod === 'all' ? 'সব সময়কাল' : selectedPeriod === 'prior' ? 'পূর্বের' : '১২ই মার্চ পর'}
                  </span>
                </div>
              </div>

              {/* Financial KPI stats boxes */}
              <div className="grid grid-cols-3 gap-3 pt-2">
                <div className="bg-emerald-50/60 border border-emerald-250 p-2.5 rounded-lg text-center">
                  <span className="text-[10px] text-emerald-950/70 block font-bold leading-none">নিট সঞ্চয় আমানত</span>
                  <span className="text-xs font-black text-emerald-800 block font-sans mt-1.5">
                    {formatBengaliCurrency(memberBalanceAll)}
                  </span>
                </div>
                <div className="bg-amber-500/5 border border-amber-500/25 p-2.5 rounded-lg text-center">
                  <span className="text-[10px] text-slate-500 block font-bold leading-none">আনুপাতিক লভ্যাংশ</span>
                  <span className="text-xs font-black text-amber-705 block font-sans mt-1.5">
                    {formatBengaliCurrency(roundedProfit)}
                  </span>
                </div>
                <div className="bg-red-50/50 border border-red-200 p-2.5 rounded-lg text-center">
                  <span className="text-[10px] text-red-950/70 block font-bold leading-none">বকেয়া ধার বা ঋণ</span>
                  <span className="text-xs font-black text-red-600 block font-sans mt-1.5">
                    {formatBengaliCurrency(memberOutstandingLoan)}
                  </span>
                </div>
              </div>

              {/* Net claim status box */}
              <div className="bg-gradient-to-r from-emerald-950 to-green-905 text-white rounded-xl p-3.5 border border-emerald-950 flex justify-between items-center">
                <div className="space-y-0.5">
                  <span className="text-[9.5px] text-emerald-250 block font-bold uppercase tracking-wider">সদস্যের নিট প্রদেয়/প্রাপ্যমান</span>
                  <p className="text-[10px] text-stone-300 leading-snug">সূত্র: (নিট সঞ্চয় + লভ্যাংশ) - বকেয়া ঋণ</p>
                </div>
                <span className="text-md font-black text-amber-300 font-sans">
                  {formatBengaliCurrency(memberBalanceAll + roundedProfit - memberOutstandingLoan)}
                </span>
              </div>

              {/* Informative summary bullet points */}
              <div className="text-[10px] text-stone-500 border-t border-dashed border-stone-200 pt-3 relative">
                <p className="italic">💡 "পিডিএফ ও প্রিন্ট করুন" বাটনে ক্লিক করলে ব্রাউজারের প্রিন্ট ডায়ালগ ওপেন হবে। সেখান থেকে আপনি সরাসরি কাগজী প্রিন্ট নিতে পারেন অথবা <strong>"Save as PDF"</strong> সিলেক্ট করে ফাইলটি ডাউনলোড করে সোশ্যাল মিডিয়ায় শেয়ার করতে পারেন।</p>
              </div>
            </div>

            {/* Action buttons footer */}
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full">
              <button
                onClick={handlePrintStatement}
                className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl cursor-pointer transition flex items-center justify-center gap-1 shadow-md active:scale-95"
              >
                <Printer className="h-4 w-4 text-white" />
                প্রিন্ট ও পিডিএফ
              </button>
              
              <button
                onClick={() => downloadElementAsImage("member-statement-print-view", `সদস্য_বিবরণী_${selectedMember.name}`)}
                className="flex-1 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs rounded-xl cursor-pointer transition flex items-center justify-center gap-1 shadow-md active:scale-95"
              >
                <ImageIcon className="h-4 w-4 text-white" />
                ছবি ডাউনলোড (PNG)
              </button>
              
              <button
                onClick={() => setIsStatementPreviewOpen(false)}
                className="w-24 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-xs rounded-xl cursor-pointer transition border border-stone-200"
              >
                বাতিল
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Floating Posting Transaction Modal popup */}
      {isPostingModalOpen && selectedMember && (
        <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center z-[60] p-4 animate-fade-in">
          <motion.div 
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-2xl shadow-2xl border max-w-md w-full p-6 space-y-4 relative"
          >
            <div className="flex justify-between items-center border-b pb-2.5">
              <h3 className="font-bold text-sm text-stone-950 flex items-center gap-1.5">
                <PlusCircle className="h-5 w-5 text-emerald-800" />
                লেনদেন পোস্টিং ({selectedMember.name})
              </h3>
              <button 
                onClick={() => setIsPostingModalOpen(false)}
                className="text-stone-500 hover:text-stone-850 px-2.5 py-1 text-xs font-bold rounded-lg bg-stone-100 cursor-pointer"
              >
                বন্ধ করুন
              </button>
            </div>

            <form onSubmit={handlePostDeposit} className="space-y-4">
              {/* Mode Selection */}
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1">লেনদেন ক্যাটাগরি *</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPostingCategory('deposit')}
                    className={`py-2 px-3 rounded-lg text-xs font-bold transition-all border cursor-pointer ${
                      postingCategory === 'deposit' 
                        ? 'bg-emerald-900 border-emerald-955 text-amber-300 shadow-sm font-black' 
                        : 'bg-stone-50 text-stone-700 border-stone-250 hover:bg-stone-100'
                    }`}
                  >
                    আমানত / সঞ্চয়
                  </button>
                  <button
                    type="button"
                    onClick={() => setPostingCategory('loan')}
                    className={`py-2 px-3 rounded-lg text-xs font-bold transition-all border cursor-pointer ${
                      postingCategory === 'loan' 
                        ? 'bg-amber-600 border-amber-700 text-white shadow-sm font-black' 
                        : 'bg-stone-50 text-stone-700 border-stone-250 hover:bg-stone-100'
                    }`}
                  >
                    ধার / ঋণ (Loan)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Action Type */}
                <div>
                  <label className="text-xs font-semibold text-gray-700 block mb-1">লেনদেনের ধরন *</label>
                  {postingCategory === 'deposit' ? (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setDepType('deposit')}
                        className={`py-2 px-3 rounded-lg text-xs font-bold transition-all border cursor-pointer ${
                          depType === 'deposit' 
                            ? 'bg-emerald-600 border-emerald-700 text-white shadow-sm' 
                            : 'bg-emerald-50 text-emerald-800 border-emerald-250 hover:bg-emerald-100'
                        }`}
                      >
                         আমানত আদায় (+)
                      </button>
                      <button
                        type="button"
                        onClick={() => setDepType('return')}
                        className={`py-2 px-3 rounded-lg text-xs font-bold transition-all border cursor-pointer ${
                          depType === 'return' 
                            ? 'bg-red-650 border-red-700 text-white shadow-sm' 
                            : 'bg-red-50 text-red-805 border-red-200 hover:bg-red-100'
                        }`}
                      >
                         আমানত ফেরত (-)
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                       <button
                         type="button"
                         onClick={() => setLoanType('give')}
                         className={`py-2 px-3 rounded-lg text-xs font-bold transition-all border cursor-pointer ${
                           loanType === 'give' 
                             ? 'bg-amber-500 border-amber-600 text-white shadow-sm' 
                             : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
                         }`}
                       >
                         ঋণ প্রদান (-)
                       </button>
                       <button
                         type="button"
                         onClick={() => setLoanType('receive')}
                         className={`py-2 px-3 rounded-lg text-xs font-bold transition-all border cursor-pointer ${
                           loanType === 'receive' 
                             ? 'bg-emerald-600 border-emerald-700 text-white shadow-sm' 
                             : 'bg-emerald-50 text-emerald-850 border-emerald-200 hover:bg-emerald-100'
                         }`}
                       >
                         ঋণ ফেরত আদায় (+)
                       </button>
                    </div>
                  )}
                </div>

                {/* Amount */}
                <div>
                  <label className="text-xs font-semibold text-gray-700 block mb-1">টাকার পরিমাণ (টাকা) *</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    placeholder="উদাঃ ৫০০০"
                    value={depAmount}
                    onChange={(e) => setDepAmount(cleanAndConvertDigits(e.target.value))}
                    className="w-full text-xs font-sans px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Entry Date */}
                <div>
                  <label className="text-xs font-semibold text-gray-700 block mb-1">তারিখ *</label>
                  <input
                    type="date"
                    required
                    value={depDate}
                    onChange={(e) => setDepDate(e.target.value)}
                    className="w-full text-xs font-sans px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-slate-50"
                  />
                </div>

                {/* Requirement 7 Option Selection - Prior vs Since March 12, 2025 */}
                <div>
                  <label className="text-xs font-semibold text-gray-755 block mb-1">হিসাব বিভাজন ক্যাটাগরি *</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setDepPeriod('since_12_march')}
                      className={`py-2 px-2.5 rounded-lg text-xs font-semibold transition-all border flex flex-col items-center justify-center cursor-pointer ${
                        depPeriod === 'since_12_march' 
                          ? 'bg-amber-100 border-amber-400 text-amber-955 font-bold' 
                          : 'bg-stone-50 text-stone-600 border-stone-200'
                      }`}
                    >
                      <span className="text-[10px] leading-tight">১২ মার্চ থেকে</span>
                      <span className="text-[8px] opacity-80 leading-tight">নতুন হিসাব</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDepPeriod('prior')}
                      className={`py-2 px-2.5 rounded-lg text-xs font-semibold transition-all border flex flex-col items-center justify-center cursor-pointer ${
                        depPeriod === 'prior' 
                          ? 'bg-amber-100 border-amber-400 text-amber-955 font-bold' 
                          : 'bg-stone-50 text-stone-600 border-stone-200'
                      }`}
                    >
                      <span className="text-[10px] leading-tight">পুরাতন হিসাব</span>
                      <span className="text-[8px] opacity-80 leading-tight">১২ মার্চের পূর্বের</span>
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1">সংক্ষিপ্ত বিবরণ/নোট</label>
                <input
                  type="text"
                  placeholder={
                    postingCategory === 'deposit'
                      ? 'উদাঃ ২০২৫ সালের এপ্রিল আমানত আদায়'
                      : (loanType === 'give' ? 'উদাঃ নতুন ব্যবসা লোন' : 'উদাঃ ঋণের কিস্তি আদায়')
                  }
                  value={depNote}
                  onChange={(e) => setDepNote(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-slate-50"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsPostingModalOpen(false)}
                  className="w-1/3 py-2.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-xs border border-stone-300 cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-lg bg-emerald-800 hover:bg-emerald-950 font-bold text-white text-xs border-b-2 border-emerald-955 shadow flex items-center justify-center gap-2 cursor-pointer"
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
            className="grid grid-cols-1 lg:grid-cols-12 gap-6"
          >
            
            {/* Left Section: Member Register & Search (5 Columns on Large screens) */}
            <div className={`${isAdmin ? 'lg:col-span-5' : 'lg:col-span-12 lg:max-w-3xl lg:mx-auto'} space-y-3 w-full`}>
              
              {/* Compact row with Selected Period indicator/selector and Add Member button */}
              <div className="flex items-center justify-between gap-3 bg-stone-50 border border-emerald-150 p-2 sm:p-2.5 rounded-xl">
                <div className="flex items-center gap-1.5 text-stone-700 font-bold text-[10.5px]">
                  <Calendar className="h-3.5 w-3.5 text-emerald-800 shrink-0" />
                  <span>সময়কাল:</span>
                  <span className="bg-amber-100 text-amber-955 border border-amber-300 px-2 py-0.5 rounded-md text-[9.5px] font-black">
                    {selectedPeriod === 'all' ? 'যৌথ (সব)' : selectedPeriod === 'prior' ? 'পুরাতন' : '১২ মার্চ পর'}
                  </span>
                </div>

                {isAdmin && !isRegisterFormOpen && (
                  <button
                    onClick={() => setIsRegisterFormOpen(true)}
                    className="py-1 px-2.5 rounded-lg bg-natural-green hover:bg-natural-green/95 text-white font-extrabold text-[10.5px] transition-all flex items-center gap-1 cursor-pointer shadow-xs border border-emerald-900"
                  >
                    <UserPlus className="h-3 w-3 text-natural-gold" />
                    <span>+ সদস্য</span>
                  </button>
                )}
              </div>

              {/* Member Registration Widget */}
              {isAdmin && isRegisterFormOpen && (
                <div className="bg-white rounded-xl shadow-md border border-emerald-100 p-4">
                  <div className="flex items-center justify-between mb-3 border-b border-stone-100 pb-1.5">
                    <h3 className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                      <UserPlus className="h-4 w-4 text-emerald-600" />
                      নতুন সদস্য নিবন্ধন
                    </h3>
                    <button
                      type="button"
                      onClick={() => setIsRegisterFormOpen(false)}
                      className="text-[10px] text-red-650 hover:text-red-800 font-bold px-2 py-0.5 rounded bg-red-50 hover:bg-red-100 transition-all cursor-pointer"
                    >
                      বাতিল
                    </button>
                  </div>
                  <form onSubmit={handleRegisterMember} className="space-y-3">
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[10px] font-semibold text-gray-700 block mb-0.5">সদস্য আইডি (ID) *</label>
                        <input
                          type="text"
                          required
                          placeholder="উদাঃ 1006"
                          value={newMemberId}
                          onChange={(e) => setNewMemberId(cleanAndConvertId(e.target.value))}
                          className="w-full text-xs font-sans px-2.5 py-1.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-semibold text-gray-700 block mb-0.5">সদস্যের নাম *</label>
                        <input
                          type="text"
                          required
                          placeholder="উদাঃ মোঃ শামীম হোসেন"
                          value={newMemberName}
                          onChange={(e) => setNewMemberName(e.target.value)}
                          className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[10px] font-semibold text-gray-700 block mb-0.5">মোবাইল নাম্বার *</label>
                        <input
                          type="tel"
                          required
                          placeholder="উদাঃ 017XXXXXXXX"
                          value={newMemberMobile}
                          onChange={(e) => setNewMemberMobile(cleanAndConvertId(e.target.value))}
                          className="w-full text-xs font-sans px-2.5 py-1.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-semibold text-gray-700 block mb-0.5">ঠিকানা</label>
                        <input
                          type="text"
                          placeholder="উদাঃ ছৈলা গ্রাম"
                          value={newMemberAddress}
                          onChange={(e) => setNewMemberAddress(e.target.value)}
                          className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="w-full text-xs py-1.5 px-3 rounded-lg bg-emerald-755 text-white font-bold hover:bg-emerald-800 hover:shadow-xs transition-all flex items-center justify-center gap-1.5 border-b-2 border-emerald-990 cursor-pointer"
                    >
                      <PlusCircle className="h-3.5 w-3.5" />
                      নিবন্ধন সম্পন্ন করুন
                    </button>
                  </form>
                </div>
              )}

              {/* Member Search / Selector Widget */}
              <div className="bg-white rounded-xl shadow border border-emerald-100 p-3 sm:p-4 flex flex-col lg:h-[840px] md:h-[720px] h-[550px]">
                
                {/* Search input field */}
                <div className="relative mb-2.5">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                    <Search className="h-4 w-4" />
                  </span>
                  <input
                    type="text"
                    placeholder="আইডি, নাম বা মোবাইল নাম্বার খুঁজুন..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full text-xs pl-9 pr-4 py-1.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                  />
                </div>

                {/* List with scrollbar */}
                <div className="flex-1 overflow-y-auto space-y-1 pr-1 custom-scrollbar">
                  {filteredMembers.length === 0 ? (
                    <div className="text-center py-8 text-gray-400 text-xs text-stone-500">
                      কোন সদস্য পাওয়া যায়নি!
                    </div>
                  ) : (
                    filteredMembers.map((member) => {
                      const isSelected = member.id === selectedMemberId;
                      
                      // Calculate active member balance dynamically
                      const memberDeps = deposits.filter(d => d.memberId === member.id);
                      const depSum = memberDeps.filter(d => d.type === 'deposit').reduce((s, i) => s + i.amount, 0);
                      const retSum = memberDeps.filter(d => d.type === 'return').reduce((s, i) => s + i.amount, 0);
                      const bal = depSum - retSum;

                      return (
                        <div
                          key={member.id}
                          onClick={() => {
                            setSelectedMemberId(member.id);
                          }}
                          className={`w-full text-left p-1.5 sm:p-2 rounded-lg border transition-all flex items-center justify-between group cursor-pointer ${
                            isSelected 
                              ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs animate-pulse-subtle' 
                              : 'bg-white hover:bg-slate-50 border-slate-100'
                          }`}
                          title="সদস্য প্রোফাইল ও বিবরণী ওপেন করুন"
                        >
                          <div className="flex-1 flex items-center gap-2 text-left min-w-0">
                            {renderAvatar(member, "h-7.5 w-7.5 text-[9.5px] shrink-0 font-bold")}
                            <div className="min-w-0">
                              {/* Member Name with explicit detailed profile button next to it */}
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <p className={`font-extrabold text-[11.5px] transition-colors uppercase truncate ${isSelected ? 'text-white' : 'text-emerald-950'}`}>
                                  {member.name}
                                </p>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedMemberId(member.id);
                                    setViewMode('profile');
                                  }}
                                  className={`text-[8px] px-1 py-0.2 rounded border transition-all flex items-center gap-0.5 cursor-pointer hover:scale-105 active:scale-95 shrink-0 ${
                                    isSelected 
                                      ? 'bg-emerald-700 border-emerald-500 text-amber-300 hover:bg-emerald-800 font-bold' 
                                      : 'bg-emerald-50 border-emerald-150 text-emerald-850 hover:bg-emerald-100 font-bold'
                                  }`}
                                  title="সদস্য প্রোফাইল ও পাসবই বিবরণী ওপেন করুন"
                                >
                                  পাসবই ↗
                                </button>
                              </div>
                              <p className={`text-[9px] font-sans ${isSelected ? 'text-emerald-100' : 'text-slate-500'} flex items-center flex-wrap gap-x-1 mt-0.5 leading-none`}>
                                <span>আইডি: <strong>{toBanglaNumber(member.id)}</strong></span>
                                <span>•</span>
                                <span>{member.mobile}</span>
                              </p>
                            </div>
                          </div>
                          
                          {/* Right Side Balance display */}
                          <div className="text-right pl-1.5 select-none border-l border-stone-250/25 shrink-0 min-w-[65px]">
                            <span className={`text-[10px] font-black font-sans block leading-none ${isSelected ? 'text-amber-300' : 'text-slate-900'}`}>
                              {formatBengaliCurrency(bal)}
                            </span>
                            <span className={`text-[8px] mt-0.5 block leading-none ${isSelected ? 'text-emerald-200' : 'text-stone-400'}`}>আমানত স্থিতি</span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

            </div>

            {/* Right Section: Member Profile Details & Transaction Logging (7 Columns) */}
            <div className="lg:col-span-7">
              
              {selectedMember ? (
                <div className="space-y-6">
                  


                  {/* Member Transaction Ledger Log - Filtered */}
                  <div className="bg-white rounded-xl shadow border border-emerald-100 p-5">
                    <h4 className="text-xs font-bold text-gray-900 mb-3 flex items-center justify-between">
                      <span className="flex items-center gap-1"><Notebook className="h-4 w-4 text-emerald-600" /> সদস্যের সঞ্চয় বিবরণী</span>
                      <span className="text-[10px] text-gray-500 bg-slate-100 py-0.5 px-2.5 rounded-full">
                        ফিল্টারকৃত মোট: {toBanglaNumber(selectedMemberDeposits.length)} টি এন্ট্রি
                      </span>
                    </h4>
                    
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-100 text-[10px] text-slate-500 bg-slate-50">
                            <th className="py-2.5 px-2">তারিখ</th>
                            <th className="py-2.5 px-2">বিবরণ / নোট</th>
                            <th className="py-2.5 px-2 text-center">সময়কাল বিভাজন</th>
                            <th className="py-2.5 px-2 text-right">আদায় (+)</th>
                            <th className="py-2.5 px-2 text-right">ফেরত (-)</th>
                            {isAdmin && <th className="py-2.5 px-2 text-right">অ্যাকশন</th>}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs">
                          {selectedMemberDeposits.length === 0 ? (
                            <tr>
                              <td colSpan={isAdmin ? 6 : 5} className="py-8 text-center text-stone-400 text-xs italic">
                                এই মেম্বারের ফিল্টার মেয়াদে কোনো আমানত লেনদেনের হিসাব মেলেনি!
                              </td>
                            </tr>
                          ) : (
                            selectedMemberDeposits
                              .slice()
                              .sort((a,b) => b.date.localeCompare(a.date))
                              .map((d) => (
                                <tr key={d.id} className="hover:bg-amber-50/20 transition-all">
                                  <td className="py-2.5 px-2 font-sans text-[11px] font-medium text-slate-600">{toBanglaNumber(d.date)}</td>
                                  <td className="py-2.5 px-2 max-w-[150px] truncate">{d.note}</td>
                                  <td className="py-2.5 px-2 text-center">
                                    <span className={`inline-block text-[9px] px-2 py-0.5 rounded-full font-bold ${
                                      d.period === 'since_12_march' 
                                        ? 'bg-amber-100 text-amber-800' 
                                        : 'bg-stone-100 text-stone-700'
                                    }`}>
                                      {d.period === 'since_12_march' ? '১২ মার্চ হতে' : 'পুরাতন'}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-2 text-right font-semibold text-emerald-700 font-sans">
                                    {d.type === 'deposit' ? formatBengaliCurrency(d.amount) : '—'}
                                  </td>
                                  <td className="py-2.5 px-2 text-right font-semibold text-red-650 font-sans">
                                    {d.type === 'return' ? formatBengaliCurrency(d.amount) : '—'}
                                  </td>
                                  {isAdmin && (
                                    <td className="py-2.5 px-2 text-right scale-90 origin-right space-x-1 whitespace-nowrap">
                                      <button
                                        type="button"
                                        onClick={() => handleStartEditDeposit(d)}
                                        className="p-1 inline-flex items-center justify-center rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 transition cursor-pointer"
                                        title="সম্পাদনা"
                                      >
                                        <Edit className="h-3 w-3" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setDeleteDepositItem(d)}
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
                      </table>
                    </div>
                  </div>

                </div>
              ) : (
                <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-xl p-12 text-center text-slate-500 h-[600px] flex flex-col justify-center items-center">
                  <User className="h-14 w-14 text-slate-300 mb-3" />
                  <p className="font-bold text-gray-700 text-md">কোনো সদস্য নির্বাচিত নেই!</p>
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
              className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-red-100 space-y-4"
            >
              <div className="flex items-center gap-3 text-red-700 pb-2 border-b border-stone-100">
                <Trash2 className="h-6 w-6" />
                <h3 className="text-md font-extrabold">সদস্য ডিলিট নিশ্চিতকরণ 🚨</h3>
              </div>
              
              <p className="text-xs text-stone-655 leading-relaxed font-semibold">
                আপনি কি নিশ্চিতভাবে সদস্য <span className="text-stone-950 font-black">"{selectedMember.name}"</span> কে চিরতরে মুছে ফেলতে চান? এতে উনার সমস্ত পূর্বের ও বর্তমান আমানত ও ঋণের খতিয়ান চিরতরে বিলুপ্ত হয়ে যাবে। এবং রিয়াল-টাইম ব্যালেন্স হিসাব পুনঃসংযোজিত হবে।
              </p>

              <div className="bg-red-50 border border-red-200/55 p-3 rounded-lg text-[10px] text-red-900 leading-normal font-bold">
                সতর্কতা: এই অপারেশনটি সম্পাদন করার পর তা আর পূর্বাবস্থায় ফিরিয়ে নেওয়া সম্ভব নয়।
              </div>

              <div className="flex items-center gap-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setIsDeleteConfirmOpen(false)}
                  className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold rounded-xl text-xs transition cursor-pointer"
                >
                  বাতিল করুন
                </button>
                <button
                  type="button"
                  onClick={handleDeleteMemberConfirm}
                  className="px-4 py-2 bg-red-650 hover:bg-red-700 text-white font-extrabold rounded-xl text-xs transition cursor-pointer shadow-md"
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
              className="relative bg-white rounded-2xl border border-stone-150 shadow-2xl max-w-md w-full overflow-hidden p-6 z-10 font-sans"
            >
              <div className="pb-3 border-b border-stone-150 flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Edit className="h-5 w-5 text-emerald-700" />
                  <h3 className="text-sm font-extrabold text-stone-900">আমানতের তথ্য সংশোধন ✏️</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingDeposit(null)}
                  className="p-1 rounded-lg hover:bg-stone-100 text-stone-400 hover:text-stone-700 transition cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleSaveEditDeposit} className="space-y-4 text-xs font-semibold text-stone-850">
                <div>
                  <label className="text-stone-650 font-bold block mb-1">লেনদেনের ধরন *</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setEditDepType('deposit')}
                      className={`py-2 px-3 rounded-lg text-xs font-bold transition border cursor-pointer ${
                        editDepType === 'deposit'
                          ? 'bg-emerald-600 border-emerald-700 text-white shadow-sm'
                          : 'bg-emerald-50 text-emerald-850 border-emerald-100 hover:bg-emerald-105'
                      }`}
                    >
                      আমানত আদায় (+)
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditDepType('return')}
                      className={`py-2 px-3 rounded-lg text-xs font-bold transition border cursor-pointer ${
                        editDepType === 'return'
                          ? 'bg-red-650 border-red-750 text-white shadow-sm'
                          : 'bg-red-50 text-red-700 border-red-100 hover:bg-red-105'
                      }`}
                    >
                      আমানত ফেরত (-)
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-stone-650 font-bold block mb-1">টাকার পরিমাণ *</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      value={editDepAmount}
                      onChange={(e) => setEditDepAmount(cleanAndConvertDigits(e.target.value))}
                      className="w-full text-xs font-sans p-2.5 rounded-lg border border-stone-300 font-bold focus:ring-1 focus:ring-emerald-700 outline-none bg-white"
                    />
                  </div>

                  <div>
                    <label className="text-stone-650 font-bold block mb-1">লেনদেনের তারিখ *</label>
                    <input
                      type="date"
                      required
                      value={editDepDate}
                      onChange={(e) => setEditDepDate(e.target.value)}
                      className="w-full text-xs font-sans p-2.5 rounded-lg border border-stone-300 font-bold focus:ring-1 focus:ring-emerald-700 outline-none bg-stone-50"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-stone-650 font-bold block mb-1">হিসাব বিভাজন ক্যাটাগরি *</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setEditDepPeriod('since_12_march')}
                      className={`py-2 px-2.5 rounded-lg text-xs font-semibold border flex flex-col items-center justify-center cursor-pointer ${
                        editDepPeriod === 'since_12_march'
                          ? 'bg-amber-100 border-amber-400 text-amber-950 font-bold'
                          : 'bg-stone-50 text-stone-600 border-stone-200'
                      }`}
                    >
                      <span className="text-[10px] leading-tight">১২ মার্চ থেকে</span>
                      <span className="text-[8px] opacity-80 leading-tight">নতুন হিসাব</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditDepPeriod('prior')}
                      className={`py-2 px-2.5 rounded-lg text-xs font-semibold border flex flex-col items-center justify-center cursor-pointer ${
                        editDepPeriod === 'prior'
                          ? 'bg-amber-100 border-amber-400 text-amber-950 font-bold'
                          : 'bg-stone-50 text-stone-600 border-stone-200'
                      }`}
                    >
                      <span className="text-[10px] leading-tight">পুরাতন হিসাব</span>
                      <span className="text-[8px] opacity-80 leading-tight">১২ মার্চের পূর্বের</span>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-stone-650 font-bold block mb-1">সংক্ষিপ্ত নোট বিবরণী</label>
                  <textarea
                    value={editDepNote}
                    onChange={(e) => setEditDepNote(e.target.value)}
                    rows={2}
                    className="w-full text-xs p-2.5 rounded-lg border border-stone-300 focus:ring-1 focus:ring-emerald-700 outline-none bg-white"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-stone-100">
                  <button
                    type="button"
                    onClick={() => setEditingDeposit(null)}
                    className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl transition cursor-pointer"
                  >
                    বাতিল করুন
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl transition cursor-pointer shadow-md"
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
              className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-red-100 space-y-4 font-sans"
            >
              <div className="flex items-center gap-3 text-red-750 pb-2 border-b border-stone-100">
                <Trash2 className="h-5 w-5" />
                <h3 className="text-sm font-extrabold text-stone-900">আমানত ডিলিট নিশ্চিতকরণ 🚨</h3>
              </div>

              <p className="text-xs text-stone-655 leading-relaxed font-semibold">
                আপনি কি আদায়ের রেকর্ড তারিখ <span className="text-stone-900 font-bold">{toBanglaNumber(deleteDepositItem.date)}</span> এবং টাকার পরিমাণ <span className="text-red-650 font-extrabold">{formatBengaliCurrency(deleteDepositItem.amount)}</span> এর আমানত লেনদেন বিবরণীটি চিরতরে মুছে ফেলতে চান?
              </p>

              <div className="flex items-center gap-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setDeleteDepositItem(null)}
                  className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold rounded-xl text-[11px] transition cursor-pointer"
                >
                  বাতিল করুন
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteDeposit}
                  className="px-4 py-2 bg-red-650 hover:bg-red-700 text-white font-extrabold rounded-xl text-[11px] transition cursor-pointer shadow-md"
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
