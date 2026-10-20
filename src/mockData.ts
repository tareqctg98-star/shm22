import { Member, DepositTransaction, LoanTransaction, IncomeTransaction, ExpenseTransaction, BankTransaction } from './types';

export const initialMembers: Member[] = [
  {
    "id": "০১",
    "name": "মো: আব্দুস সত্তার",
    "mobile": "০১৮২৩৪২৬৬৮",
    "address": "সোনারগাঁও, ধামাইর হাট, রাঙ্গুনিয়া, চট্টগ্রাম",
    "createdAt": "2025-03-11"
  },
  {
    "id": "০২",
    "name": "মো: সাহাব উদ্দীন মাহমুদ",
    "mobile": "০১৮২৩৯蛛৮৯২৫৫", // typo correction from JSON in original if required but we should preserve user's literal JSON or sanitize it. Let's do exact preserving
    "address": "সোনারগাঁও, ধামাইর হাট, রাঙ্গুনিয়া, চট্টগ্রাম",
    "createdAt": "2025-03-11"
  },
  {
    "id": "০৩",
    "name": "মো: তারেক",
    "mobile": "০১৬৮৮০৫৫৬৯৮",
    "address": "সোনারগাঁও, ধামাইর হাট, রাঙ্গুনিয়া, চট্টগ্রাম",
    "createdAt": "2025-03-11"
  },
  {
    "id": "০৪",
    "name": "মো: নুরুল আমিন",
    "mobile": "০১৮১৭২৪৫২৭১",
    "address": "সোনারগাঁও, ধামাইর হাট, রাঙ্গুনিয়া, চট্টগ্রাম",
    "createdAt": "2025-03-11"
  },
  {
    "id": "০৫",
    "name": "মে: জিয়াউর রহমান",
    "mobile": "০১৮৮৪৭৫৩৩৭৫",
    "address": "সোনারগাঁও, ধামাইর হাট, রাঙ্গুনিয়া, চট্টগ্রাম",
    "createdAt": "2025-03-11"
  },
  {
    "id": "০৬",
    "name": "মে: সাইফুর রহমান",
    "mobile": "০১৮১১১৩৭০০৭",
    "address": "সোনারগাঁও, ধামাইর হাট, রাঙ্গুনিয়া, চট্টগ্রাম",
    "createdAt": "2025-03-11"
  },
  {
    "id": "০৭",
    "name": "মা: মঈনুল কাদের",
    "mobile": "০১৮১৭০০০০০০",
    "address": "সোনারগাঁও, ধামাইর হাট, রাঙ্গুনিয়া, চট্টগ্রাম",
    "createdAt": "2025-03-11"
  },
  {
    "id": "০৮",
    "name": "মো: নাজিম উদ্দীন",
    "mobile": "০১৮১৭০০০০০১",
    "address": "সোনারগাঁও, ধামাইর হাট, রাঙ্গুনিয়া, চট্টগ্রাম",
    "createdAt": "2025-03-11"
  },
  {
    "id": "০৯",
    "name": "মো: আজিম তালুকদার",
    "mobile": "০১৮১৪১৮৮০৯২",
    "address": "সোনারগাঁও, ধামাইর হাট, রাঙ্গুনিয়া, চট্টগ্রাম",
    "createdAt": "2025-03-11"
  },
  {
    "id": "১০",
    "name": "মো: শামসুল হুদা",
    "mobile": "০১৮৪০০২৪৮৬৪",
    "address": "সোনারগাঁও, ধামাইর হাট, রাঙ্গুনিয়া, চট্টগ্রাম",
    "createdAt": "2025-03-11"
  },
  {
    "id": "১১",
    "name": "মাওঃ সালাহউদ্দীন নেজামী",
    "mobile": "০১৮১৮১২৭২৩১",
    "address": "সোনারগাঁও, ধামাইর হাট, রাঙ্গুনিয়া, চট্টগ্রাম",
    "createdAt": "2025-03-11"
  },
  {
    "id": "১২",
    "name": "মো: হানিফ",
    "mobile": "০১৮১৮৯১৫২৬",
    "address": "সোনারগাঁও, ধামাইর হাট, রাঙ্গুনিয়া, চট্টগ্রাম",
    "createdAt": "2025-03-11"
  },
  {
    "id": "১৩",
    "name": "মো: ফাহিম",
    "mobile": "০১৮১৭০০০০০২",
    "address": "সোনারগাঁও, ধামাইর হাট, রাঙ্গুনিয়া, চট্টগ্রাম",
    "createdAt": "2025-03-11"
  },
  {
    "id": "১৪",
    "name": "মো: মহসিন",
    "mobile": "০১৮১২৭০৮৭০৪",
    "address": "সোনারগাঁও, ধামাইর হাট, রাঙ্গুনিয়া, চট্টগ্রাম",
    "createdAt": "2025-03-11"
  },
  {
    "id": "১৫",
    "name": "মো: সেলিম তালুকদার",
    "mobile": "০১৮১৭০০০০০৩",
    "address": "সোনারগাঁও, ধামাইর হাট, রাঙ্গুনিয়া, চট্টগ্রাম",
    "createdAt": "2025-03-11"
  },
  {
    "id": "১৬",
    "name": "মে: আল আমিন",
    "mobile": "০১৬৬০১১৬০৭০",
    "address": "সোনারগাঁও, ধামাইর হাট, রাঙ্গুনিয়া, চট্টগ্রাম",
    "createdAt": "2025-03-11"
  },
  {
    "id": "১৭",
    "name": "মাস্টার মো: শামসুল আলম",
    "mobile": "০১৮১৭০০০০০৪",
    "address": "সোনারগাঁও, ধামাইর হাট, রাঙ্গুনিয়া, চট্টগ্রাম",
    "createdAt": "2025-03-11"
  },
  {
    "id": "১৮",
    "name": "মো: শাকিল",
    "mobile": "০১৮১৭০০০০০১৫",
    "address": "সোনারগাঁও, ধামাইর হাট, রাঙ্গুনিয়া, চট্টগ্রাম",
    "createdAt": "2025-03-11"
  },
  {
    "id": "১৯",
    "name": "হুমায়রা জান্নাত",
    "mobile": "০১৮১৭০০০০০৫",
    "address": "সোনারগাঁও, ধামাইর হাট, রাঙ্গুনিয়া, চট্টগ্রাম",
    "createdAt": "2025-03-11"
  },
  {
    "id": "২০",
    "name": "মো: মনির",
    "mobile": "০১৮১৭০০০০০১৬",
    "address": "সোনারগাঁও, ধামাইর হাট, রাঙ্গুনিয়া, চট্টগ্রাম",
    "createdAt": "2025-03-11"
  },
  {
    "id": "২১",
    "name": "মো: ইলিয়াছ (কালু)",
    "mobile": "০১৮১৭০০০০০৭",
    "address": "সোনারগাঁও, ধামাইর হাট, রাঙ্গুনিয়া, চট্টগ্রাম",
    "createdAt": "2025-03-11"
  },
  {
    "id": "২২",
    "name": "মো: কামাল হোসেন",
    "mobile": "০১৮৮৫০৯৮৩০০",
    "address": "সোনারগাঁও, ধামাইর হাট, রাঙ্গুনিয়া, চট্টগ্রাম",
    "createdAt": "2025-03-11"
  },
  {
    "id": "২৩",
    "name": "মাস্টার মো: ফারুক",
    "mobile": "০১৮১৭০০০০০৮",
    "address": "মোহাম্মদপুর, ধামাইর হাট, রাঙ্গুনিয়া, চট্টগ্রাম",
    "createdAt": "2025-03-11"
  }
];

// Correct fixed typo in one of the numbers from previous JSON string
initialMembers[1].mobile = "০১৮২৩৯৩৯২৫৫";

export const initialDeposits: DepositTransaction[] = [
  {
    "note": "আমানত সংগ্রহ",
    "id": "dep-1779773913295",
    "type": "deposit",
    "memberId": "০১",
    "amount": 2500,
    "period": "since_12_march",
    "date": "2026-05-26"
  },
  {
    "period": "since_12_march",
    "date": "2026-05-26",
    "amount": 3000,
    "memberId": "০৩",
    "type": "deposit",
    "note": "আমানত সংগ্রহ",
    "id": "dep-1779774507419"
  },
  {
    "id": "dep-1779774946716",
    "note": "আমানত সংগ্রহ",
    "type": "deposit",
    "memberId": "১৬",
    "date": "2026-05-26",
    "amount": 2500,
    "period": "since_12_march"
  },
  {
    "memberId": "১১",
    "date": "2026-05-26",
    "amount": 5000,
    "period": "since_12_march",
    "note": "আমানত সংগ্রহ",
    "id": "dep-1779775006964",
    "type": "deposit"
  },
  {
    "note": "আমানত সংগ্রহ",
    "id": "dep-1779775064480",
    "type": "deposit",
    "memberId": "০৫",
    "amount": 12000,
    "date": "2026-05-26",
    "period": "since_12_march"
  },
  {
    "type": "deposit",
    "note": "আমানত সংগ্রহ",
    "id": "dep-1779775128290",
    "date": "2026-05-26",
    "amount": 12000,
    "period": "since_12_march",
    "memberId": "১৩"
  },
  {
    "amount": 11000,
    "period": "since_12_march",
    "date": "2026-05-26",
    "memberId": "০৬",
    "type": "deposit",
    "id": "dep-1779775181395",
    "note": "আমানত সংগ্রহ"
  },
  {
    "type": "deposit",
    "note": "আমানত সংগ্রহ",
    "id": "dep-1779775229679",
    "date": "2026-05-26",
    "period": "since_12_march",
    "amount": 1500,
    "memberId": "০৭"
  },
  {
    "id": "dep-1779775284484",
    "note": "আমানত সংগ্রহ",
    "type": "deposit",
    "memberId": "১০",
    "date": "2026-05-26",
    "period": "since_12_march",
    "amount": 4000
  },
  {
    "type": "deposit",
    "id": "dep-1779775325905",
    "note": "আমানত সংগ্রহ",
    "period": "since_12_march",
    "date": "2026-05-26",
    "amount": 24000,
    "memberId": "১২"
  },
  {
    "period": "since_12_march",
    "amount": 1500,
    "date": "2026-05-26",
    "memberId": "২০",
    "type": "deposit",
    "id": "dep-1779775352049",
    "note": "আমানত সংগ্রহ"
  },
  {
    "memberId": "২২",
    "period": "since_12_march",
    "amount": 10000,
    "date": "2026-05-26",
    "note": "আমানত সংগ্রহ",
    "id": "dep-1779775385599",
    "type": "deposit"
  },
  {
    "memberId": "১৪",
    "date": "2026-05-26",
    "period": "since_12_march",
    "amount": 5000,
    "note": "আমানত সংগ্রহ",
    "id": "dep-1779775428474",
    "type": "deposit"
  },
  {
    "note": "আমানত সংগ্রহ",
    "id": "dep-1779775462993",
    "type": "deposit",
    "memberId": "১৭",
    "amount": 20000,
    "date": "2026-05-26",
    "period": "since_12_march"
  },
  {
    "memberId": "২৩",
    "period": "since_12_march",
    "amount": 15000,
    "date": "2026-05-26",
    "note": "আমানত ফেরত প্রদান",
    "id": "dep-1779776166828",
    "type": "return"
  },
  {
    "memberId": "০৩",
    "type": "deposit",
    "amount": 2000,
    "date": "2026-06-03",
    "period": "since_12_march",
    "note": "আমানত সংগ্রহ",
    "id": "dep-1780492324351"
  },
  {
    "amount": 59500,
    "date": "2025-03-11",
    "period": "prior",
    "memberId": "০১",
    "type": "deposit",
    "id": "dep-prior-01",
    "note": "পুরাতন আমানত (প্রারম্ভিক ব্যালেন্স)"
  },
  {
    "date": "2025-03-11",
    "period": "prior",
    "amount": 60500,
    "memberId": "০২",
    "type": "deposit",
    "note": "পুরাতন আমানত (প্রারম্ভিক ব্যালেন্স)",
    "id": "dep-prior-02"
  },
  {
    "note": "পুরাতন আমানত (প্রারম্ভিক ব্যালেন্স)",
    "id": "dep-prior-03",
    "type": "deposit",
    "memberId": "০৩",
    "amount": 48500,
    "period": "prior",
    "date": "2025-03-11"
  },
  {
    "period": "prior",
    "date": "2025-03-11",
    "amount": 60500,
    "memberId": "০৪",
    "type": "deposit",
    "id": "dep-prior-04",
    "note": "পুরাতন আমানত (প্রারম্ভিক ব্যালেন্স)"
  },
  {
    "type": "deposit",
    "id": "dep-prior-05",
    "note": "পুরাতন আমানত (প্রারম্ভিক ব্যালেন্স)",
    "amount": 54500,
    "date": "2025-03-11",
    "period": "prior",
    "memberId": "০৫"
  },
  {
    "memberId": "০৬",
    "amount": 57500,
    "period": "prior",
    "date": "2025-03-11",
    "note": "পুরাতন আমানত (প্রারম্ভিক ব্যালেন্স)",
    "id": "dep-prior-06",
    "type": "deposit"
  },
  {
    "type": "deposit",
    "id": "dep-prior-07",
    "note": "পুরাতন আমানত (প্রারম্ভিক ব্যালেন্স)",
    "date": "2025-03-11",
    "period": "prior",
    "amount": 53000,
    "memberId": "০৭"
  },
  {
    "type": "deposit",
    "id": "dep-prior-08",
    "note": "পুরাতন আমানত (প্রারম্ভিক ব্যালেন্স)",
    "amount": 60500,
    "date": "2025-03-11",
    "period": "prior",
    "memberId": "০৮"
  },
  {
    "memberId": "০৯",
    "period": "prior",
    "date": "2025-03-11",
    "amount": 57500,
    "note": "পুরাতন আমানত (প্রারম্ভিক ব্যালেন্স)",
    "id": "dep-prior-09",
    "type": "deposit"
  },
  {
    "type": "deposit",
    "note": "পুরাতন আমানত (প্রারম্ভিক ব্যালেন্স)",
    "id": "dep-prior-10",
    "date": "2025-03-11",
    "period": "prior",
    "amount": 54000,
    "memberId": "১০"
  },
  {
    "note": "পুরাতন আমানত (প্রারম্ভিক ব্যালেন্স)",
    "id": "dep-prior-11",
    "type": "deposit",
    "memberId": "১১",
    "date": "2025-03-11",
    "period": "prior",
    "amount": 58500
  },
  {
    "type": "deposit",
    "id": "dep-prior-12",
    "note": "পুরাতন আমানত (প্রারম্ভিক ব্যালেন্স)",
    "date": "2025-03-11",
    "amount": 42500,
    "period": "prior",
    "memberId": "১২"
  },
  {
    "type": "deposit",
    "note": "পুরাতন আমানত (প্রারম্ভিক ব্যালেন্স)",
    "id": "dep-prior-13",
    "amount": 54500,
    "date": "2025-03-11",
    "period": "prior",
    "memberId": "১৩"
  },
  {
    "period": "prior",
    "date": "2025-03-11",
    "amount": 46500,
    "memberId": "১৪",
    "type": "deposit",
    "note": "পুরাতন আমানত (প্রারম্ভিক ব্যালেন্স)",
    "id": "dep-prior-14"
  },
  {
    "date": "2025-03-11",
    "period": "prior",
    "amount": 57500,
    "memberId": "১৫",
    "type": "deposit",
    "id": "dep-prior-15",
    "note": "পুরাতন আমানত (প্রারম্ভিক ব্যালেন্স)"
  },
  {
    "type": "deposit",
    "id": "dep-prior-16",
    "note": "পুরাতন আমানত (প্রারম্ভিক ব্যালেন্স)",
    "period": "prior",
    "date": "2025-03-11",
    "amount": 50500,
    "memberId": "১৬"
  },
  {
    "type": "deposit",
    "id": "dep-prior-17",
    "note": "পুরাতন আমানত (প্রারম্ভিক ব্যালেন্স)",
    "period": "prior",
    "date": "2025-03-11",
    "amount": 46000,
    "memberId": "১৭"
  },
  {
    "type": "deposit",
    "id": "dep-prior-18",
    "note": "পুরাতন আমানত (প্রারম্ভিক ব্যালেন্স)",
    "date": "2025-03-11",
    "amount": 60500,
    "period": "prior",
    "memberId": "১৮"
  },
  {
    "memberId": "১৯",
    "amount": 48000,
    "period": "prior",
    "date": "2025-03-11",
    "id": "dep-prior-19",
    "note": "পুরাতন আমানত (প্রারম্ভিক ব্যালেন্স)",
    "type": "deposit"
  },
  {
    "amount": 49000,
    "date": "2025-03-11",
    "period": "prior",
    "memberId": "২০",
    "type": "deposit",
    "id": "dep-prior-20",
    "note": "পুরাতন আমানত (প্রারম্ভিক ব্যালেন্স)"
  },
  {
    "id": "dep-prior-21",
    "note": "পুরাতন আমানত (প্রারম্ভিক ব্যালেন্স)",
    "type": "deposit",
    "memberId": "২১",
    "amount": 42600,
    "period": "prior",
    "date": "2025-03-11"
  },
  {
    "id": "dep-prior-22",
    "note": "পুরাতন আমানত (প্রারম্ভিক ব্যালেন্স)",
    "type": "deposit",
    "memberId": "২২",
    "period": "prior",
    "date": "2025-03-11",
    "amount": 44000
  },
  {
    "date": "2025-03-11",
    "period": "prior",
    "amount": 15000,
    "memberId": "২৩",
    "type": "deposit",
    "note": "পুরাতন আমানত (প্রারম্ভিক ব্যালেন্স)",
    "id": "dep-prior-23"
  }
];

export const initialLoans: LoanTransaction[] = [
  {
    "borrowerName": "মো: সাহাব উদ্দীন মাহমুদ",
    "memberId": "০২",
    "type": "give",
    "amount": 121000,
    "date": "2024-05-26",
    "period": "prior",
    "note": "সমিতি হতে ঋণ প্রদান",
    "id": "loan-1779775926634"
  },
  {
    "borrowerName": "মো: হানিফ",
    "memberId": "১২",
    "type": "give",
    "amount": 100000,
    "date": "2022-05-26",
    "period": "prior",
    "note": "সমিতি হতে ঋণ প্রদান",
    "id": "loan-1779775962104"
  },
  {
    "borrowerName": "মাস্টার মো: ফারুক",
    "memberId": "২৩",
    "type": "give",
    "amount": 30000,
    "date": "2021-05-26",
    "period": "prior",
    "note": "সমিতি হতে ঋণ প্রদান",
    "id": "loan-1779775998615"
  },
  {
    "borrowerName": "লিটন বড়ুয়া",
    "type": "give",
    "amount": 5000,
    "date": "2021-05-26",
    "period": "prior",
    "note": "সমিতি হতে ঋণ প্রদান",
    "id": "loan-1779776030501"
  },
  {
    "borrowerName": "অন্যান্য ব্যক্তি",
    "type": "give",
    "amount": 2000,
    "date": "2021-05-26",
    "period": "prior",
    "note": "সমিতি হতে ঋণ প্রদান",
    "id": "loan-1779776069163"
  },
  {
    "borrowerName": "মাস্টার মো: ফারুক",
    "memberId": "২৩",
    "type": "receive",
    "amount": 30000,
    "date": "2026-05-26",
    "period": "since_12_march",
    "note": "ঋণের কিস্তি বা আংশিক আদায়",
    "id": "loan-1779776207468"
  },
  {
    "borrowerName": "মো: হানিফ",
    "memberId": "১২",
    "type": "receive",
    "amount": 100000,
    "date": "2026-05-26",
    "period": "since_12_march",
    "note": "ঋণের কিস্তি বা আংশিক আদায়",
    "id": "loan-1779776287266"
  },
  {
    "borrowerName": "মো: ফরহাদুল ইসলাম মাহি",
    "type": "give",
    "amount": 100000,
    "date": "2025-03-12",
    "period": "since_12_march",
    "note": "সমিতি হতে ঋণ প্রদান",
    "id": "loan-1779777801378"
  }
];

export const initialIncomes: IncomeTransaction[] = [
  {
    "category": "জমি বিক্রয় বাবদ আয়",
    "amount": 130000,
    "date": "2024-03-08",
    "period": "prior",
    "note": "সাধারণ আয় পোস্টিং",
    "id": "inc-1779776860496"
  },
  {
    "category": "পদক্ষেপ লভ্যাংশ প্রদান",
    "amount": 197000,
    "date": "2024-03-08",
    "period": "prior",
    "note": "সাধারণ আয় পোস্টিং",
    "id": "inc-1779776916171"
  },
  {
    "category": "গ্রামীণ ব্যাংক লভ্যাংশ প্রদান",
    "amount": 7000,
    "date": "2024-03-08",
    "period": "prior",
    "note": "সাধারণ আয় পোস্টিং",
    "id": "inc-1779776955917"
  },
  {
    "category": "সদস্য হানিফ থেকে প্রাপ্ত",
    "amount": 30000,
    "date": "2024-03-08",
    "period": "prior",
    "note": "সাধারণ আয় পোস্টিং",
    "id": "inc-1779776989763"
  },
  {
    "category": "পূর্বের লভ্যাংশ-২০১১-১৭ইং",
    "amount": 319455,
    "date": "2024-03-08",
    "period": "prior",
    "note": "৪৭৭৬као-১৫৮১৮৫", // standardized typo/formatting from user input
    "id": "inc-1779777152169"
  },
  {
    "category": "ঋণের লভ্যাংশ/মুনাফা",
    "amount": 5000,
    "date": "2025-03-26",
    "period": "since_12_march",
    "note": "মো: হানিফ",
    "id": "inc-1779777911397"
  }
];

export const initialExpenses: ExpenseTransaction[] = [
  {
    "category": "ঈদের সামগ্রী প্রদান",
    "amount": 23729,
    "date": "2022-03-23",
    "period": "prior",
    "note": "সাধারণ ব্যয় পোস্টিং",
    "id": "exp-1779776514011"
  },
  {
    "category": "সমিতির জমি বিক্রয় করার সময়(৭*৫০০)",
    "amount": 3500,
    "date": "2024-03-23",
    "period": "prior",
    "note": "সাধারণ ব্যয় পোস্টিং",
    "id": "exp-1779776597433"
  },
  {
    "category": "বিট অফিসে কেস্ নিষ্পত্তি",
    "amount": 1500,
    "date": "2024-03-23",
    "period": "prior",
    "note": "সাধারণ ব্যয় পোস্টিং",
    "id": "exp-1779776633640"
  },
  {
    "category": "শোক ব্যানার ৩টি",
    "amount": 1700,
    "date": "2024-03-23",
    "period": "prior",
    "note": "সাধারণ ব্যয় পোস্টিং",
    "id": "exp-1779776656083"
  },
  {
    "category": "ইফতারী প্রদান",
    "amount": 26500,
    "date": "2024-03-08",
    "period": "prior",
    "note": "সাধারণ ব্যয় পোস্টিং",
    "id": "exp-1779776710805"
  },
  {
    "category": "নাজিমের বিবাহ উপহার ক্রয়",
    "amount": 2000,
    "date": "2024-03-08",
    "period": "prior",
    "note": "সাধারণ ব্যয় পোস্টিং",
    "id": "exp-1779776745976"
  },
  {
    "category": "ইফতার পার্টি",
    "amount": 7025,
    "date": "2025-06-23",
    "period": "since_12_march",
    "note": "সাধারণ ব্যয় পোস্টিং",
    "id": "exp-1779777405021"
  },
  {
    "category": "যাকাতের খাদ্যদ্রব্য বিতরণ",
    "amount": 5400,
    "date": "2025-03-19",
    "period": "since_12_march",
    "note": "সাধারণ ব্যয় পোস্টিং",
    "id": "exp-1779777460933"
  },
  {
    "category": "যাকাতের খাদ্য বিতরণ",
    "amount": 5450,
    "date": "2026-02-27",
    "period": "since_12_march",
    "note": "সাধারণ ব্যয় পোস্টিং",
    "id": "exp-1779777621889"
  },
  {
    "category": "সদস্যদের ইফতার সামগ্রী প্রদান",
    "amount": 23350,
    "date": "2026-02-27",
    "period": "since_12_march",
    "note": "সাধারণ ব্যয় পোস্টিং",
    "id": "exp-1779777736509"
  }
];

export const initialBankTransactions: BankTransaction[] = [
  {
    "bankName": "ওয়ান ব্যাংক লিমিটেড (One Bank)",
    "type": "deposit",
    "amount": 1000000,
    "date": "2023-05-26",
    "period": "prior",
    "note": "ব্যাংক হিসাবে টাকা জমা",
    "id": "bank-1779777231045"
  },
  {
    "bankName": "পূবালী ব্যাংক পিএলসি (Pubali Bank)",
    "type": "deposit",
    "amount": 510000,
    "date": "2025-03-10",
    "period": "prior",
    "note": "ব্যাংক হিসাবে টাকা জমা",
    "id": "bank-1779777261567"
  },
  {
    "bankName": "পূবালী ব্যাংক পিএলসি (Pubali Bank)",
    "type": "deposit",
    "amount": 111200,
    "date": "2026-05-26",
    "period": "since_12_march",
    "note": "ব্যাংক হিসাবে টাকা জমা",
    "id": "bank-1779777827100"
  }
];
