import { DepositTransaction, LoanTransaction, IncomeTransaction, ExpenseTransaction, BankTransaction, PeriodType, PeriodLabelsConfig } from './types';
import html2canvas from 'html2canvas';

export const DEFAULT_PERIOD_LABELS: PeriodLabelsConfig = {
  allTitle: 'যৌথ হিসাব (সব সময়)',
  allShort: 'যৌথ (সব)',
  priorTitle: 'পুরাতন হিসাব (১২ মার্চ আগে)',
  priorShort: '১২ মার্চ আগে',
  priorDesc: '১২ মার্চ ২০২৫ এর পূর্বের',
  sinceTitle: 'নতুন হিসাব (১২ মার্চ পরে)',
  sinceShort: '১২ মার্চ পরে',
  sinceDesc: '১২ মার্চ ২০২৫ পরবর্তী'
};

export function getPeriodLabels(): PeriodLabelsConfig {
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem('sh_period_labels');
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          ...DEFAULT_PERIOD_LABELS,
          ...(parsed && typeof parsed === 'object' ? parsed : {})
        };
      }
    } catch (e) {
      console.warn('Could not parse sh_period_labels from localStorage:', e);
    }
  }
  return { ...DEFAULT_PERIOD_LABELS };
}

export function savePeriodLabelsLocal(labels: PeriodLabelsConfig): void {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem('sh_period_labels', JSON.stringify(labels));
    } catch (e) {
      console.warn('Could not save sh_period_labels to localStorage:', e);
    }
  }
}

export function formatPeriodLabel(
  period: 'all' | PeriodType,
  labels: PeriodLabelsConfig = getPeriodLabels(),
  variant: 'title' | 'short' | 'desc' = 'title'
): string {
  if (period === 'all') {
    return variant === 'short' ? labels.allShort : labels.allTitle;
  }
  if (period === 'prior') {
    if (variant === 'short') return labels.priorShort;
    if (variant === 'desc') return labels.priorDesc;
    return labels.priorTitle;
  }
  if (variant === 'short') return labels.sinceShort;
  if (variant === 'desc') return labels.sinceDesc;
  return labels.sinceTitle;
}

// Get active language
export function getAppLanguage(): 'bn' | 'en' {
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem('sh_language');
    if (saved === 'en' || saved === 'bn') return saved;
  }
  return 'bn';
}

// Convert English numbers to Bangla digits if language is 'bn'
export function toBanglaNumber(num: number | string): string {
  const lang = getAppLanguage();
  if (lang === 'en') {
    return num.toString();
  }
  const banglaDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return num
    .toString()
    .replace(/[0-9]/g, (digit) => banglaDigits[parseInt(digit)]);
}

// Format number with localized digits without any currency symbol
export function formatBengaliCurrency(amount: number): string {
  const lang = getAppLanguage();
  const isNegative = amount < 0;
  const absAmount = Math.abs(amount);
  
  // Format with commas correctly
  const formatted = absAmount.toLocaleString('en-IN');
  const currencySymbol = '';
  
  if (lang === 'en') {
    return (isNegative ? '- ' : '') + currencySymbol + formatted;
  }
  return (isNegative ? 'ঋণাত্মক ' : '') + currencySymbol + toBanglaNumber(formatted);
}

// Interface for holding computed totals
export interface FinancialSummary {
  openingCash: number;
  totalDeposits: number;
  totalReturns: number;
  netDeposits: number;
  totalLoansGiven: number;
  totalLoansRecovered: number;
  outstandingLoans: number;
  totalIncomes: number;
  totalExpenses: number;
  netProfit: number;
  bankDeposits: number;
  bankProfits: number;
  bankWithdrawals: number;
  bankBalance: number;
  endingCash: number;
  netCapital: number; // Net capital = Total Deposits - Total Returns + Incomes - Expenses
}

export function isBankProfitIncomeCategory(category?: string): boolean {
  const cat = (category || '').trim();
  return (
    cat === 'ব্যাংক লভ্যাংশ প্রাপ্তি' ||
    cat === 'ব্যাংক প্রদত্ত লভ্যাংশ' ||
    cat.includes('ব্যাংক লভ্যাংশ')
  );
}

export function isUnlinkedBankProfitIncome(
  inc: IncomeTransaction,
  bankProfitIncomeIds: Set<string>
): boolean {
  if (bankProfitIncomeIds.has(inc.id)) return false;
  if (inc.id === 'inc-1779776955917') return false; // Legacy prior-period settled dividend in mockData
  return isBankProfitIncomeCategory(inc.category);
}

export function calculateSummary(
  periodFilter: 'all' | PeriodType,
  deposits: DepositTransaction[],
  loans: LoanTransaction[],
  incomes: IncomeTransaction[],
  expenses: ExpenseTransaction[],
  bankTransactions: BankTransaction[]
): FinancialSummary {
  // If periodFilter is 'all':
  // - openingCash = 0
  // - calculations include all transactions.
  
  // If periodFilter is 'prior':
  // - openingCash = 0
  // - calculations include only prior transactions.

  // If periodFilter is 'since_12_march':
  // - openingCash is calculated purely from 'prior' transactions
  // - other transactions include only 'since_12_march'

  // Helper to sum by condition
  const sumDeposits = (list: DepositTransaction[]) => list.reduce((sum, item) => sum + item.amount, 0);
  const sumLoans = (list: LoanTransaction[]) => list.reduce((sum, item) => sum + item.amount, 0);
  const sumInc = (list: IncomeTransaction[]) => list.reduce((sum, item) => sum + item.amount, 0);
  const sumExp = (list: ExpenseTransaction[]) => list.reduce((sum, item) => sum + item.amount, 0);
  const sumBank = (list: BankTransaction[]) => list.reduce((sum, item) => sum + item.amount, 0);

  const allBankProfitIncomeIds = new Set(
    bankTransactions.filter(b => b.type === 'profit').map(b => `inc-${b.id}`)
  );

  // 1. Calculate historical Prior values to determine Opening Cash and Opening Capital if needed
  const priorDeps = deposits.filter(d => d.period === 'prior');
  const priorLoans = loans.filter(l => l.period === 'prior');
  const priorIncs = incomes.filter(i => i.period === 'prior');
  const priorExps = expenses.filter(e => e.period === 'prior');
  const priorBank = bankTransactions.filter(b => b.period === 'prior');

  const priorDepSum = sumDeposits(priorDeps.filter(d => d.type === 'deposit'));
  const priorRetSum = sumDeposits(priorDeps.filter(d => d.type === 'return'));
  
  const priorLoanGiveSum = sumLoans(priorLoans.filter(l => l.type === 'give'));
  const priorLoanRecSum = sumLoans(priorLoans.filter(l => l.type === 'receive'));
  
  const priorIncSum = sumInc(priorIncs);
  const priorExpSum = sumExp(priorExps);
  
  const priorBankDepSum = sumBank(priorBank.filter(b => b.type === 'deposit'));
  const priorBankProfitSum = sumBank(priorBank.filter(b => b.type === 'profit'));
  const priorBankWithSum = sumBank(priorBank.filter(b => b.type === 'withdraw'));

  // Bank profits (both linked bankTransactions and unlinked bank profit entries in incomes)
  // stay in bankBalance and NEVER enter Hand Cash (priorCashBalance) until withdrawn.
  const priorIncomeIds = new Set(priorIncs.map(i => i.id));
  const priorSyncedBankProfitSum = sumBank(
    priorBank.filter(b => b.type === 'profit' && priorIncomeIds.has(`inc-${b.id}`))
  );
  const priorDirectBankProfitIncomes = sumInc(
    priorIncs.filter(i => isUnlinkedBankProfitIncome(i, allBankProfitIncomeIds))
  );

  // Prior Cash physical in-hand formula:
  // incoming: deposits, loan receives, cash-only incomes, bank withdrawals
  // outgoing: returns, loan gives, expenses, bank deposits
  const priorInflow = priorDepSum + priorLoanRecSum + priorIncSum + priorBankWithSum;
  const priorOutflow =
    priorRetSum +
    priorLoanGiveSum +
    priorExpSum +
    priorBankDepSum +
    priorSyncedBankProfitSum +
    priorDirectBankProfitIncomes;
  const priorCashBalance = priorInflow - priorOutflow;

  // Let's filter transaction lists according to current filter
  const targetDeposits = periodFilter === 'all' ? deposits : deposits.filter(d => d.period === periodFilter);
  const targetLoans = periodFilter === 'all' ? loans : loans.filter(l => l.period === periodFilter);
  const targetIncomes = periodFilter === 'all' ? incomes : incomes.filter(i => i.period === periodFilter);
  const targetExpenses = periodFilter === 'all' ? expenses : expenses.filter(e => e.period === periodFilter);
  const targetBank = periodFilter === 'all' ? bankTransactions : bankTransactions.filter(b => b.period === periodFilter);

  // Totals for target period
  const totalDeposits = sumDeposits(targetDeposits.filter(d => d.type === 'deposit'));
  const totalReturns = sumDeposits(targetDeposits.filter(d => d.type === 'return'));
  const netDeposits = totalDeposits - totalReturns;

  const totalLoansGiven = sumLoans(targetLoans.filter(l => l.type === 'give'));
  const totalLoansRecovered = sumLoans(targetLoans.filter(l => l.type === 'receive'));
  const outstandingLoans = totalLoansGiven - totalLoansRecovered; // for selected period only (differential if filtered)

  const bankDeposits = sumBank(targetBank.filter(b => b.type === 'deposit'));
  const bankProfitRecords = sumBank(targetBank.filter(b => b.type === 'profit'));
  const directBankProfitIncomes = sumInc(
    targetIncomes.filter(i => isUnlinkedBankProfitIncome(i, allBankProfitIncomeIds))
  );
  const bankProfits = bankProfitRecords + directBankProfitIncomes;
  const bankWithdrawals = sumBank(targetBank.filter(b => b.type === 'withdraw'));
  const bankBalance = bankDeposits + bankProfits - bankWithdrawals;

  // Check for any bank profit records not yet synced in incomes so totalIncomes always includes all bank profits
  const targetIncomeIds = new Set(targetIncomes.map(i => i.id));
  const unsyncedBankProfits = sumBank(
    targetBank.filter(b => b.type === 'profit' && !targetIncomeIds.has(`inc-${b.id}`))
  );
  const syncedBankProfits = bankProfitRecords - unsyncedBankProfits;

  const totalIncomes = sumInc(targetIncomes) + unsyncedBankProfits;
  const totalExpenses = sumExp(targetExpenses);
  const netProfit = totalIncomes - totalExpenses;

  // Setup openingCash based on periodFilter
  let openingCash = 0;
  if (periodFilter === 'since_12_march') {
    openingCash = priorCashBalance;
  }

  // Cash movement for selected target transactions (all bank profits go to bankBalance, NOT hand cash)
  const targetInflow = totalDeposits + totalLoansRecovered + (totalIncomes - unsyncedBankProfits) + bankWithdrawals;
  const targetOutflow =
    totalReturns +
    totalLoansGiven +
    totalExpenses +
    bankDeposits +
    syncedBankProfits +
    directBankProfitIncomes;
  const endingCash = (periodFilter === 'since_12_march') 
    ? (openingCash + targetInflow - targetOutflow)
    : (targetInflow - targetOutflow);

  // Calculated Net Capital (নীট মূলধন স্থিতি) = Capital Contributions/Deposits - Returns + cumulative Profit
  // If registered since 12 march, opening capital can also carry forward from prior period (Prior Deposits - Prior Returns + Prior Incomes - Prior Expenses)
  let openingCapital = 0;
  if (periodFilter === 'since_12_march') {
    const priorUnsyncedBankProfits = priorBankProfitSum - priorSyncedBankProfitSum;
    openingCapital = (priorDepSum - priorRetSum) + ((priorIncSum + priorUnsyncedBankProfits) - priorExpSum);
  }
  
  const netCapital = (periodFilter === 'since_12_march')
    ? (openingCapital + netDeposits + netProfit)
    : (netDeposits + netProfit);

  return {
    openingCash,
    totalDeposits,
    totalReturns,
    netDeposits,
    totalLoansGiven,
    totalLoansRecovered,
    outstandingLoans,
    totalIncomes,
    totalExpenses,
    netProfit,
    bankDeposits,
    bankProfits,
    bankWithdrawals,
    bankBalance,
    endingCash,
    netCapital
  };
}

// Get bank balances specifically for each of the 10 banks
export function calculateBankSpecificBalances(bankTransactions: BankTransaction[]) {
  const balances: Record<string, number> = {};
  
  bankTransactions.forEach(t => {
    if (!balances[t.bankName]) {
      balances[t.bankName] = 0;
    }
    if (t.type === 'deposit' || t.type === 'profit') {
      balances[t.bankName] += t.amount;
    } else {
      balances[t.bankName] -= t.amount;
    }
  });

  return balances;
}

// Get digital ID for a member - returns a formatted ID based on main name initial and numeric code e.g. S-01, T-03
export function getDigitalIdForMember(member: { id: string; name: string; digitalId?: string }): string {
  if (member.digitalId && member.digitalId.trim()) return member.digitalId.trim();

  // Convert any Bengali digits in member.id to English digits
  const banglaDigitsMap = {'০':'0','১':'1','২':'2','৩':'3','৪':'4','৫':'5','৬':'6','৭':'7','৮':'8','৯':'9'};
  const cleanIdStr = member.id.replace(/[০-৯]/g, (match) => banglaDigitsMap[match as keyof typeof banglaDigitsMap] || match);
  const numericId = parseInt(cleanIdStr.replace(/\D/gi, ''), 10);
  
  // Format member's number as 2-digit pad (or more if greater than 99)
  let idNumberStr = "01";
  if (!isNaN(numericId) && numericId > 0) {
    idNumberStr = numericId < 10 ? `0${numericId}` : numericId.toString();
  } else {
    idNumberStr = cleanIdStr.trim() || "01";
  }

  // Determine main name starting letter by stripping common titles & prefixes
  let name = member.name || "";
  name = name.replace(/\s+/g, " ").trim();

  const prefixesBengali = [
    "মো:", "মোঃ", "মে:", "মেঃ", "মা:", "মাঃ", "মুহা:", "মোহাম্মদ", "মুহাম্মদ", "মোসা:", "মোসাম্মত", "মোসাম্মৎ", "এমডি",
    "আব্দুস", "আব্দুল", "আব্দুর", "আবু", "সৈয়দ", "সৈয়দা", "বেগম"
  ];

  const prefixesEnglish = [
    "MD.", "MD", "MR.", "MR", "MRS.", "MRS", "MS.", "MS", "DR.", "DR", "MOHAMMAD", "MUHAMMAD", "MOHAMED", "MOUHAMAD",
    "ABDUL", "ABDUS", "ABDUR", "ABU", "SYED"
  ];

  let words = name.split(" ");
  let changed = true;
  while (changed && words.length > 1) {
    changed = false;
    const firstWord = words[0];
    const firstWordUpper = firstWord.toUpperCase();
    
    if (prefixesEnglish.includes(firstWordUpper) || prefixesEnglish.includes(firstWordUpper.replace(/\.$/, ""))) {
      words.shift();
      changed = true;
      continue;
    }
    
    if (prefixesBengali.includes(firstWord) || prefixesBengali.includes(firstWord.replace(/[:ঃমোঃ]/g, ""))) {
      words.shift();
      changed = true;
      continue;
    }
  }

  const coreName = words.join(" ").trim() || name;
  const firstChar = coreName.charAt(0);

  let initialLetter = "S"; // Fallback
  
  if (/[a-zA-Z]/.test(firstChar)) {
    initialLetter = firstChar.toUpperCase();
  } else {
    // Map Bengali character to equivalent English letter
    const bengaliToEnglishMap: Record<string, string> = {
      'অ': 'A', 'আ': 'A', 'ই': 'I', 'ঈ': 'I', 'উ': 'U', 'ঊ': 'U', 'এ': 'E', 'ঐ': 'A', 'ও': 'O', 'ঔ': 'O',
      'ক': 'K', 'খ': 'K', 'গ': 'G', 'ঘ': 'G', 
      'চ': 'C', 'ছ': 'C', 
      'জ': 'J', 'ঝ': 'J', 'য': 'J',
      'ট': 'T', 'ঠ': 'T', 'ত': 'T', 'থ': 'T',
      'ড': 'D', 'ঢ': 'D', 'দ': 'D', 'ধ': 'D',
      'ন': 'N', 'ণ': 'N',
      'প': 'P', 'ফ': 'F',
      'ব': 'B', 'ভ': 'V',
      'ম': 'M',
      'র': 'R',
      'ল': 'L',
      'শ': 'S', 'ষ': 'S', 'স': 'S',
      'হ': 'H', 'য়': 'Y'
    };
    initialLetter = bengaliToEnglishMap[firstChar] || "S";
  }

  return `${initialLetter}-${idNumberStr}`;
}

// Convert single OKLCH color string to RGB/RGBA
export function convertOklchToRgb(oklchStr: string): string {
  // Normalize formatting (commas, slashes, spaces)
  const normalized = oklchStr
    .toLowerCase()
    .replace(/[,/]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // match oklch(L C H / A) or oklch(L C H)
  const match = normalized.match(/oklch\(\s*([0-9.]+%?)\s+([0-9.]+)\s+([0-9.]+(deg|rad|turn)?)(?:\s+([0-9.]+%?))?\s*\)/);
  if (!match) {
    return oklchStr; // Return original if pattern didn't match
  }

  const lStr = match[1];
  const cStr = match[2];
  const hStr = match[3];
  const aStr = match[5];

  // Parse L (Lightness)
  let L = 0;
  if (lStr.endsWith('%')) {
    L = parseFloat(lStr) / 100;
  } else {
    L = parseFloat(lStr);
  }

  // Parse C (Chroma)
  const C = parseFloat(cStr);

  // Parse H (Hue) - assumed to be degrees
  const H = parseFloat(hStr);

  // Parse A (Alpha)
  let A = 1;
  if (aStr) {
    if (aStr.endsWith('%')) {
      A = parseFloat(aStr) / 100;
    } else {
      A = parseFloat(aStr);
    }
  }

  // OKLCH -> OKLAB
  const H_rad = (H * Math.PI) / 180;
  const a = C * Math.cos(H_rad);
  const b_oklab = C * Math.sin(H_rad);

  // OKLAB -> LMS
  const L_lms = L + 0.3963377774 * a + 0.2158037573 * b_oklab;
  const M_lms = L - 0.1055613458 * a - 0.0638541728 * b_oklab;
  const S_lms = L - 0.0894841775 * a - 1.2914855480 * b_oklab;

  // LMS cubic nonlinearities
  const l_cube = L_lms * L_lms * L_lms;
  const m_cube = M_lms * M_lms * M_lms;
  const s_cube = S_lms * S_lms * S_lms;

  // LMS^3 -> Linear sRGB
  const r_linear = +4.0767416621 * l_cube - 3.3077115913 * m_cube + 0.2309699292 * s_cube;
  const g_linear = -1.2684380046 * l_cube + 2.6097574011 * m_cube - 0.3413193965 * s_cube;
  const b_linear = -0.0041960863 * l_cube - 0.7034186147 * m_cube + 1.7076147010 * s_cube;

  // Linear sRGB -> Standard sRGB gamma compression
  const r = r_linear <= 0.0031308 ? 12.92 * r_linear : 1.055 * Math.pow(r_linear, 1 / 2.4) - 0.055;
  const g = g_linear <= 0.0031308 ? 12.92 * g_linear : 1.055 * Math.pow(g_linear, 1 / 2.4) - 0.055;
  const b = b_linear <= 0.0031308 ? 12.92 * b_linear : 1.055 * Math.pow(b_linear, 1 / 2.4) - 0.055;

  const R = Math.max(0, Math.min(255, Math.round(r * 255)));
  const G = Math.max(0, Math.min(255, Math.round(g * 255)));
  const B = Math.max(0, Math.min(255, Math.round(b * 255)));

  if (A < 1) {
    return `rgba(${R}, ${G}, ${B}, ${A})`;
  }
  return `rgb(${R}, ${G}, ${B})`;
}

// Convert single OKLAB color string to RGB/RGBA
export function convertOklabToRgb(oklabStr: string): string {
  // Normalize formatting (commas, slashes, spaces)
  const normalized = oklabStr
    .toLowerCase()
    .replace(/[,/]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // match oklab(L a b / A) or oklab(L a b)
  const match = normalized.match(/oklab\(\s*([0-9.-]+%?)\s+([0-9.-]+%?)\s+([0-9.-]+%?)(?:\s+([0-9.-]+%?))?\s*\)/);
  if (!match) {
    return oklabStr; // Return original if pattern didn't match
  }

  const lStr = match[1];
  const aStr = match[2];
  const bStr = match[3];
  const alphaStr = match[4];

  // Parse L (Lightness)
  let L = 0;
  if (lStr.endsWith('%')) {
    L = parseFloat(lStr) / 100;
  } else {
    L = parseFloat(lStr);
  }

  // Parse a (green-red)
  let a = 0;
  if (aStr.endsWith('%')) {
    a = (parseFloat(aStr) / 100) * 0.4;
  } else {
    a = parseFloat(aStr);
  }

  // Parse b (blue-yellow)
  let b_oklab = 0;
  if (bStr.endsWith('%')) {
    b_oklab = (parseFloat(bStr) / 100) * 0.4;
  } else {
    b_oklab = parseFloat(bStr);
  }

  // Parse A (Alpha)
  let A = 1;
  if (alphaStr) {
    if (alphaStr.endsWith('%')) {
      A = parseFloat(alphaStr) / 100;
    } else {
      A = parseFloat(alphaStr);
    }
  }

  // OKLAB -> LMS
  const L_lms = L + 0.3963377774 * a + 0.2158037573 * b_oklab;
  const M_lms = L - 0.1055613458 * a - 0.0638541728 * b_oklab;
  const S_lms = L - 0.0894841775 * a - 1.2914855480 * b_oklab;

  // LMS cubic nonlinearities
  const l_cube = L_lms * L_lms * L_lms;
  const m_cube = M_lms * M_lms * M_lms;
  const s_cube = S_lms * S_lms * S_lms;

  // LMS^3 -> Linear sRGB
  const r_linear = +4.0767416621 * l_cube - 3.3077115913 * m_cube + 0.2309699292 * s_cube;
  const g_linear = -1.2684380046 * l_cube + 2.6097574011 * m_cube - 0.3413193965 * s_cube;
  const b_linear = -0.0041960863 * l_cube - 0.7034186147 * m_cube + 1.7076147010 * s_cube;

  // Linear sRGB -> Standard sRGB gamma compression
  const r = r_linear <= 0.0031308 ? 12.92 * r_linear : 1.055 * Math.pow(r_linear, 1 / 2.4) - 0.055;
  const g = g_linear <= 0.0031308 ? 12.92 * g_linear : 1.055 * Math.pow(g_linear, 1 / 2.4) - 0.055;
  const b = b_linear <= 0.0031308 ? 12.92 * b_linear : 1.055 * Math.pow(b_linear, 1 / 2.4) - 0.055;

  const R = Math.max(0, Math.min(255, Math.round(r * 255)));
  const G = Math.max(0, Math.min(255, Math.round(g * 255)));
  const B = Math.max(0, Math.min(255, Math.round(b * 255)));

  if (A < 1) {
    return `rgba(${R}, ${G}, ${B}, ${A})`;
  }
  return `rgb(${R}, ${G}, ${B})`;
}

// Global replacer for oklch and oklab colors inside style value strings
export function replaceOklchInString(str: string): string {
  if (!str || typeof str !== 'string') {
    return str;
  }
  let result = str;
  if (result.includes('oklch')) {
    result = result.replace(/oklch\([^)]+\)/g, (match) => {
      try {
        return convertOklchToRgb(match);
      } catch (e) {
        console.warn('Failed to convert OKLCH to RGB:', match, e);
        return match;
      }
    });
  }
  if (result.includes('oklab')) {
    result = result.replace(/oklab\([^)]+\)/g, (match) => {
      try {
        return convertOklabToRgb(match);
      } catch (e) {
        console.warn('Failed to convert OKLAB to RGB:', match, e);
        return match;
      }
    });
  }
  return result;
}

// Download an HTML element as PNG image using html2canvas
export async function downloadElementAsImage(
  elementId: string,
  fileName: string,
  options?: { width?: number; minHeight?: number }
) {
  const element = document.getElementById(elementId);
  if (!element) {
    console.error(`Element with id ${elementId} not found`);
    return;
  }

  // Force a wide desktop layout context (default 1200px, or explicit width like 794px for A4)
  const targetWidth = options?.width ?? Math.max(element.scrollWidth, 1200);
  const targetHeight = Math.max(element.scrollHeight, options?.minHeight ?? 1400);

  // Backup original window.getComputedStyle
  const originalGetComputedStyle = window.getComputedStyle;

  // Ensure web fonts (e.g. Hind Siliguri) have finished loading before capture
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed even if document.fonts.ready rejects
    }
  }

  // Intercept and proxy getComputedStyle calls to replace any oklch() or oklab() color outputs on the fly
  window.getComputedStyle = function (el, pseudo) {
    const style = originalGetComputedStyle(el, pseudo);
    return new Proxy(style, {
      get(target, prop) {
        if (prop === 'getPropertyValue') {
          return function (propertyName: string) {
            const val = target.getPropertyValue(propertyName);
            if (typeof val === 'string' && (val.includes('oklch') || val.includes('oklab'))) {
              return replaceOklchInString(val);
            }
            return val;
          };
        }
        const val = target[prop as any] as any;
        if (typeof val === 'function') {
          return val.bind(target);
        }
        if (typeof val === 'string' && (val.includes('oklch') || val.includes('oklab'))) {
          return replaceOklchInString(val);
        }
        return val;
      }
    }) as any;
  };
  
  try {
    const canvas = await html2canvas(element, {
      scale: 3, // Crystal-clear 3x high resolution scaling
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
      scrollX: 0,
      scrollY: 0,
      windowWidth: targetWidth,
      windowHeight: targetHeight,
      ignoreElements: (el) => {
        return el.classList.contains('no-print') || el.classList.contains('print-hide');
      },
      onclone: (clonedDoc) => {
        const clonedElement = clonedDoc.getElementById(elementId);
        if (clonedElement) {
          // Reset any responsive mobile CSS transforms on parent stage containers before capture
          let ancestor = clonedElement.parentElement;
          while (ancestor && ancestor !== clonedDoc.body) {
            ancestor.style.transform = 'none';
            ancestor.style.width = 'auto';
            ancestor.style.height = 'auto';
            ancestor.style.maxWidth = 'none';
            ancestor.style.overflow = 'visible';
            if (ancestor.classList.contains('a4-stage-scroll')) {
              ancestor.style.display = 'block';
            }
            ancestor = ancestor.parentElement;
          }

          // Force cloned element to stretch cleanly to target width without clipping outer borders
          clonedElement.style.width = `${targetWidth}px`;
          clonedElement.style.maxWidth = 'none';
          clonedElement.style.transform = 'none';
          clonedElement.style.overflow = 'visible';
          clonedElement.style.height = 'auto';
          clonedElement.style.boxSizing = 'border-box';

          // Force internal horizontal scroll wrappers visible BEFORE grid/cell styles (never touch passbook info cells or table cells)
          const scrollContainers = clonedElement.querySelectorAll('.overflow-x-auto');
          scrollContainers.forEach((container: any) => {
            if (!container.closest('.passbook-info-grid')) {
              container.style.overflow = 'visible';
              container.style.width = '100%';
              container.style.maxWidth = 'none';
            }
          });

          // Convert any <input>, <textarea>, or <select> inside the cloned target to plain <div> elements so values never clip
          const formControls = clonedElement.querySelectorAll('input, textarea, select');
          formControls.forEach((control) => {
            const inputEl = control as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
            if (inputEl.type === 'hidden' || inputEl.type === 'file') return;

            const replacement = clonedDoc.createElement('div');
            replacement.className = inputEl.className;
            if (inputEl.tagName === 'SELECT') {
              const selectEl = inputEl as HTMLSelectElement;
              replacement.textContent = selectEl.options[selectEl.selectedIndex]?.text || selectEl.value || '';
            } else {
              replacement.textContent = inputEl.value || '';
            }
            replacement.style.height = 'auto';
            replacement.style.minHeight = '32px';
            replacement.style.lineHeight = '1.6';
            replacement.style.padding = '6px 8px';
            replacement.style.overflow = 'visible';
            replacement.style.whiteSpace = 'normal';
            replacement.style.wordBreak = 'normal';
            inputEl.parentNode?.replaceChild(replacement, inputEl);
          });

          // Remove any leftover truncate classes inside passbook info areas
          const truncatedNodes = clonedElement.querySelectorAll('.passbook-info-grid .truncate, .passbook-meta-value.truncate');
          truncatedNodes.forEach((node: any) => {
            node.classList.remove('truncate');
          });

          // Enforce rock-solid CSS Grid layout & fixed column proportions without mid-word Bengali splitting
          const infoGrids = clonedElement.querySelectorAll('.passbook-info-grid');
          infoGrids.forEach((grid: any) => {
            grid.style.setProperty('display', 'block', 'important');
            grid.style.setProperty('width', '100%', 'important');
            grid.style.setProperty('height', 'auto', 'important');
            grid.style.setProperty('overflow', 'visible', 'important');
            grid.style.setProperty('line-height', '1.6', 'important');
            grid.style.setProperty('box-sizing', 'border-box', 'important');
          });

          const infoRows = clonedElement.querySelectorAll('.passbook-info-row');
          infoRows.forEach((row: any) => {
            row.style.setProperty('display', 'grid', 'important');
            row.style.setProperty('grid-template-columns', '18% 32% 19% 31%', 'important');
            row.style.setProperty('align-items', 'stretch', 'important');
            row.style.setProperty('width', '100%', 'important');
            row.style.setProperty('height', 'auto', 'important');
            row.style.setProperty('overflow', 'visible', 'important');
            row.style.setProperty('line-height', '1.6', 'important');
            row.style.setProperty('box-sizing', 'border-box', 'important');
          });

          const metaCells = clonedElement.querySelectorAll('.passbook-meta-cell');
          metaCells.forEach((cell: any) => {
            cell.style.setProperty('width', 'auto', 'important');
            cell.style.setProperty('max-width', 'none', 'important');
            cell.style.setProperty('min-width', '0', 'important');
            cell.style.setProperty('height', 'auto', 'important');
            cell.style.setProperty('min-height', '32px', 'important');
            cell.style.setProperty('line-height', '1.6', 'important');
            cell.style.setProperty('padding', '6px 8px', 'important');
            cell.style.setProperty('overflow', 'visible', 'important');
            cell.style.setProperty('white-space', 'normal', 'important');
            cell.style.setProperty('word-break', 'normal', 'important');
            cell.style.setProperty('overflow-wrap', 'normal', 'important');
            cell.style.setProperty('box-sizing', 'border-box', 'important');
          });

          const firstRowCells = clonedElement.querySelectorAll('.passbook-info-row-first .passbook-meta-cell');
          firstRowCells.forEach((cell: any) => {
            cell.style.setProperty('padding-top', '8px', 'important');
            cell.style.setProperty('padding-bottom', '8px', 'important');
          });

          const metaValues = clonedElement.querySelectorAll('.passbook-meta-value');
          metaValues.forEach((valEl: any) => {
            valEl.style.setProperty('height', 'auto', 'important');
            valEl.style.setProperty('line-height', '1.6', 'important');
            valEl.style.setProperty('overflow', 'visible', 'important');
            valEl.style.setProperty('white-space', 'normal', 'important');
            valEl.style.setProperty('text-overflow', 'clip', 'important');
            valEl.style.setProperty('word-break', 'normal', 'important');
            valEl.style.setProperty('overflow-wrap', 'normal', 'important');
          });

          // Prevent tables from wrapping internally
          const tables = clonedElement.querySelectorAll('table');
          tables.forEach((table: any) => {
            table.style.width = '100%';
            table.style.maxWidth = 'none';
            table.style.overflow = 'visible';
          });
        }

        // Make sure body container inside clone is wide enough to avoid wrapping
        clonedDoc.body.style.width = `${Math.max(targetWidth + 160, 1000)}px`;
        clonedDoc.body.style.maxWidth = 'none';
        clonedDoc.body.style.overflow = 'visible';

        // Clean inline styles in cloned elements to convert oklch/oklab to RGB
        const allElements = clonedDoc.getElementsByTagName('*');
        for (let i = 0; i < allElements.length; i++) {
          const el = allElements[i] as HTMLElement;
          if (el.style) {
            for (let j = 0; j < el.style.length; j++) {
              const key = el.style[j];
              const val = el.style.getPropertyValue(key);
              if (val && (val.includes('oklch') || val.includes('oklab'))) {
                el.style.setProperty(key, replaceOklchInString(val));
              }
            }
          }
        }
      }
    });
    
    const image = canvas.toDataURL('image/png', 1.0);
    const link = document.createElement('a');
    link.download = `${fileName}.png`;
    link.href = image;
    link.click();
  } catch (err) {
    console.error('Error downloading image:', err);
  } finally {
    // Restore original getComputedStyle
    window.getComputedStyle = originalGetComputedStyle;
  }
}

