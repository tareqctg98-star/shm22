export type PeriodType = 'prior' | 'since_12_march';

export interface Member {
  id: string;
  name: string;
  mobile: string;
  address: string;
  createdAt: string;
  avatarUrl?: string;
  password?: string; // Optional custom login password
  digitalId?: string; // Digital login ID (unique number)
}

export interface DepositTransaction {
  id: string;
  memberId: string;
  type: 'deposit' | 'return'; // deposit = আমানত আদায়, return = আমানত ফেরত
  amount: number;
  date: string;
  period: PeriodType;
  note: string;
}

export interface LoanTransaction {
  id: string;
  borrowerName: string;
  memberId?: string; // If borrowed by a member, otherwise empty for outsider
  type: 'give' | 'receive'; // give = ঋণ প্রদান, receive = ঋণ ফেরত/আদায়
  amount: number;
  date: string;
  period: PeriodType;
  note: string;
}

export interface IncomeTransaction {
  id: string;
  category: string;
  amount: number;
  date: string;
  period: PeriodType;
  note: string;
}

export interface ExpenseTransaction {
  id: string;
  category: string;
  amount: number;
  date: string;
  period: PeriodType;
  note: string;
}

export interface BankTransaction {
  id: string;
  bankName: string;
  type: 'deposit' | 'withdraw' | 'profit'; // deposit = জমা, withdraw = উত্তোলন, profit = ব্যাংক প্রদত্ত লভ্যাংশ
  amount: number;
  date: string;
  period: PeriodType;
  note: string;
}

export const BANK_NAMES = [
  'ওয়ান ব্যাংক লিমিটেড (One Bank)',
  'পূবালী ব্যাংক পিএলসি (Pubali Bank)',
  'সোনালী ব্যাংক পিএলসি (Sonali Bank)',
  'অগ্রণী ব্যাংক পিএলসি (Agrani Bank)',
  'জনতা ব্যাংক পিএলসি (Janata Bank)',
  'রূপালী ব্যাংক পিএলসি (Rupali Bank)',
  'ডাচ-বাংলা ব্যাংক পিএলসি (Dutch-Bangla Bank)',
  'ইসলামী ব্যাংক বাংলাদেশ পিএলসি (Islami Bank)',
  'ব্র্যাক ব্যাংক পিএলসি (BRAC Bank)',
  'ব্যাংক এশিয়া পিএলসি (Bank Asia)'
];

export interface UserVisitLog {
  id: string;
  userRole: string;
  userId: string;
  userName: string;
  date: string;
  userAgent: string;
}

export interface PeriodLabelsConfig {
  allTitle: string;
  allShort: string;
  priorTitle: string;
  priorShort: string;
  priorDesc: string;
  sinceTitle: string;
  sinceShort: string;
  sinceDesc: string;
  updatedAt?: string;
}
