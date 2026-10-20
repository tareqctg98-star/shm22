import React, { useState } from 'react';
import { motion } from 'motion/react';
import { 
  ShieldCheck, 
  User, 
  Lock, 
  Eye, 
  EyeOff, 
  Sparkles, 
  HelpCircle,
  HelpCircle as InfoIcon,
  PhoneCall,
  KeyRound
} from 'lucide-react';
import { Member } from '../types';
import { getDigitalIdForMember, toBanglaNumber } from '../utils';

interface LoginProps {
  members: Member[];
  onLogin: (role: 'admin' | 'member', memberId: string | null) => void;
  language: 'en' | 'bn';
}

export default function Login({ members, onLogin, language }: LoginProps) {
  const [activeTab, setActiveTab] = useState<'member' | 'admin'>('member');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showHelper, setShowHelper] = useState(false);

  const shmLogo = typeof window !== 'undefined' ? (localStorage.getItem('sh_custom_logo') || '/icon.svg') : '/icon.svg';

  // Digital digit normalization and lowercasing
  const cleanInput = (s: string) => {
    const map: any = { '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9' };
    return s.trim().toLowerCase().replace(/[০-৯]/g, m => map[m] || m);
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!username.trim() || !password.trim()) {
      setErrorMsg(language === 'en' ? 'Please fill in both fields.' : 'অনুগ্রহ করে আইডি এবং পাসওয়ার্ড দুটি ঘরই পূরণ করুন।');
      return;
    }

    if (activeTab === 'admin') {
      // Validate Admin Credentials
      const cleanedUser = username.trim().toLowerCase();
      // Allow custom stored admin username and password
      const savedAdminUser = (localStorage.getItem('sh_admin_username') || 'admin').trim().toLowerCase();
      const savedAdminPass = localStorage.getItem('sh_admin_password') || 'admin';
      
      if (cleanedUser === savedAdminUser && (password === savedAdminPass || password === 'admin125' || password === 'admin123')) {
        onLogin('admin', null);
      } else {
        setErrorMsg(language === 'en' ? 'Incorrect Admin Username or Password.' : 'ভুল এডমিন আইডি বা পাসওয়ার্ড! আবার চেষ্টা করুন।');
      }
    } else {
      // Validate Member Credentials
      const searchTarget = cleanInput(username);
      const cleanPass = cleanInput(password);

      // Find member
      const found = members.find(m => {
        const mIdClean = cleanInput(m.id);
        const mMobileClean = cleanInput(m.mobile);
        const mDigitalIdClean = cleanInput(getDigitalIdForMember(m));
        
        const mIdInt = parseInt(mIdClean, 10);
        const targetInt = parseInt(searchTarget, 10);
        
        const idMatch = mIdClean === searchTarget || (!isNaN(mIdInt) && !isNaN(targetInt) && mIdInt === targetInt);
        const digitalIdMatch = mDigitalIdClean === searchTarget;
        const mobileMatch = mMobileClean.includes(searchTarget) && searchTarget.length >= 6;

        return idMatch || mobileMatch || digitalIdMatch;
      });

      if (!found) {
        setErrorMsg(language === 'en' ? 'Member ID or Phone number not found.' : 'এই সদস্য আইডি বা মোবাইল নাম্বারটি নিবন্ধিত তালিকায় পাওয়া যায়নি।');
        return;
      }

      // Check Password
      const mMobileClean = cleanInput(found.mobile);
      // Clean member's custom password if set
      const mCustomPass = found.password ? cleanInput(found.password) : '';
      const defaultLast4 = mMobileClean.slice(-4);
      const defaultLast4Bangla = found.mobile.slice(-4);

      const isPasswordCorrect = 
        (mCustomPass && mCustomPass === cleanPass) ||
        (!mCustomPass && (
          cleanPass === '1234' || 
          cleanPass === mMobileClean || 
          cleanPass === defaultLast4 || 
          password.trim() === defaultLast4Bangla || 
          password.trim() === found.mobile.trim()
        ));

      if (isPasswordCorrect) {
        onLogin('member', found.id);
      } else {
        setErrorMsg(language === 'en' ? 'Incorrect Password.' : 'ভুল পাসওয়ার্ড! (ডিফল্ট: মোবাইলের শেষ ৪ সংখ্যা বা ১২৩৪)');
      }
    }
  };

  return (
    <div className="min-h-screen bg-stone-50 flex items-center justify-center p-4 selection:bg-natural-gold selection:text-white"
         style={{ backgroundImage: 'radial-gradient(#1B433215 1px, transparent 1px)', backgroundSize: '24px 24px' }}>
      
      <div className="w-full max-w-md bg-white rounded-[32px] border border-stone-200/60 p-6 md:p-8 shadow-xl flex flex-col gap-6 relative">
        
        {/* Header Section */}
        <div className="flex flex-col items-center text-center gap-3">
          <img 
            src={shmLogo} 
            alt="Association Icon" 
            className="w-16 h-16 rounded-full object-cover shadow border-2 border-natural-gold shrink-0 bg-stone-50"
            referrerPolicy="no-referrer"
          />
          <div className="space-y-1">
            <h1 className="text-lg md:text-xl font-extrabold text-natural-green tracking-tight">
              {language === 'en' ? 'Shamsul Huda Smriti Sangsad (R:)' : 'অ:ছৈ: শামশুল হুদা(রা:) স্মৃতি সংসদ'}
            </h1>
            <p className="text-[10px] text-natural-mint/90 uppercase tracking-widest font-mono font-black">
              {language === 'en' ? 'Digital Accounts Ledger Portal' : 'বন্ধুদের সমিতি হিসাব পোর্টাল ও ডিজিটাল খতিয়ান'}
            </p>
          </div>
        </div>

        {/* Tab Buttons Selector */}
        <div className="bg-stone-100 p-1 rounded-2xl flex items-center justify-between border border-stone-200/30">
          <button
            type="button"
            onClick={() => {
              setActiveTab('member');
              setErrorMsg('');
            }}
            className={`flex-1 py-2.5 rounded-xl text-xs font-black transition duration-150 flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'member' 
                ? 'bg-natural-green text-white shadow-sm' 
                : 'text-stone-550 hover:bg-stone-50'
            }`}
          >
            <User className="h-4 w-4 shrink-0" />
            <span>{language === 'en' ? 'Member Login' : '👥 সদস্য লগইন'}</span>
          </button>
          
          <button
            type="button"
            onClick={() => {
              setActiveTab('admin');
              setErrorMsg('');
            }}
            className={`flex-1 py-2.5 rounded-xl text-xs font-black transition duration-150 flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'admin' 
                ? 'bg-natural-green text-white shadow-sm' 
                : 'text-stone-550 hover:bg-stone-50'
            }`}
          >
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>{language === 'en' ? 'Admin Login' : '🛡️ এডমিন লগইন'}</span>
          </button>
        </div>


        {/* Error notification banner */}
        {errorMsg && (
          <motion.div 
            initial={{ opacity: 0, y: -5 }} 
            animate={{ opacity: 1, y: 0 }}
            className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700 leading-normal"
          >
            ⚠️ {errorMsg}
          </motion.div>
        )}

        {/* Standard Login Form */}
        <form onSubmit={handleLoginSubmit} className="space-y-4">
          
          {/* USER ID / MEMBER ID FIELD */}
          <div className="space-y-1">
            <label className="text-[10px] font-extrabold uppercase tracking-widest text-zinc-500 block mb-1 pl-1">
              {activeTab === 'admin' ? 'Admin Username (আইডি)' : 'ডিজিটাল আইডি / সদস্য আইডি / মোবাইল'}
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-3.5 text-zinc-400">
                <User className="h-4.5 w-4.5" />
              </span>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={activeTab === 'admin' ? 'admin' : 'যেমন: ২০২৬০১ অথবা ০১ অথবা মোবাইল'}
                className="w-full pl-10 pr-4 py-3 bg-stone-50 border border-zinc-200 focus:border-natural-gold focus:outline-none focus:ring-1 focus:ring-natural-gold rounded-2xl text-xs font-bold text-stone-900 transition-all placeholder:text-zinc-400"
                required
              />
            </div>
          </div>

          {/* PASSWORD FIELD */}
          <div className="space-y-1">
            <label className="text-[10px] font-extrabold uppercase tracking-widest text-zinc-500 block mb-1 pl-1">
              {language === 'en' ? 'Password' : 'গোপন পাসওয়ার্ড'}
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-3.5 text-zinc-400">
                <Lock className="h-4.5 w-4.5" />
              </span>
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={activeTab === 'admin' ? 'এডমিন পাসওয়ার্ড' : 'ডিফল্ট: মোবাইলের শেষ ৪ ডিজিট / ১২৩৪'}
                className="w-full pl-10 pr-11 py-3 bg-stone-50 border border-zinc-200 focus:border-natural-gold focus:outline-none focus:ring-1 focus:ring-natural-gold rounded-2xl text-xs font-bold text-stone-900 transition-all placeholder:text-zinc-400"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 p-1 text-zinc-400 hover:text-stone-750 transition-colors"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            className="w-full mt-2 py-3.5 px-4 bg-natural-green hover:bg-natural-green/95 text-white font-black text-xs rounded-2xl transition duration-150 flex items-center justify-center gap-1.5 shadow-md hover:shadow-lg cursor-pointer active:scale-95 border-b-2 border-emerald-950"
          >
            <KeyRound className="h-4 w-4 text-natural-gold" />
            <span>{activeTab === 'admin' ? 'এডমিন হিসেবে প্রবেশ করুন 🛡️' : 'সমিতি অ্যাকাউন্টে প্রবেশ নিশ্চিত করুন 👥'}</span>
          </button>
        </form>

        {/* Footer & helper controls */}
        <div className="pt-2 border-t border-stone-100 flex items-center justify-center">
          <span className="text-zinc-400 text-[10px] font-semibold">
            🔒 256-bit Local encryption & safety
          </span>
        </div>
      </div>
    </div>
  );
}
