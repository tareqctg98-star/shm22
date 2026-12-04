import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import {
  BarChart3,
  FileSpreadsheet,
  TrendingUp,
  ArrowRightLeft,
  Coins,
  Building2,
  Calendar,
  AlertCircle,
  Printer,
  Users,
  Search,
  ArrowUpDown,
  FileDown,
  Image,
  PieChart,
  CheckCircle2,
} from "lucide-react";
import {
  Member,
  DepositTransaction,
  LoanTransaction,
  IncomeTransaction,
  ExpenseTransaction,
  BankTransaction,
  PeriodLabelsConfig,
} from "../types";
import {
  calculateSummary,
  formatBengaliCurrency,
  toBanglaNumber,
  getDigitalIdForMember,
  downloadElementAsImage,
  isBankProfitIncomeCategory,
  getPeriodLabels,
} from "../utils";
import * as XLSX from "xlsx";

function formatBengaliDate(dateStr: string): string {
  if (!dateStr) return "-";
  try {
    if (dateStr.includes("-")) {
      const parts = dateStr.split("-");
      if (parts.length === 3 && parts[0].length === 4) {
        // convert 2024-05-22 to 22/5/2024
        const day = parseInt(parts[2], 10).toString();
        const month = parseInt(parts[1], 10).toString();
        const year = parts[0];
        return toBanglaNumber(`${day}/${month}/${year}`);
      }
    }
    return toBanglaNumber(dateStr);
  } catch (e) {
    return toBanglaNumber(dateStr);
  }
}

function getCleanDisplayDetails(category: string, note?: string): { mainTitle: string; subtitle: string } {
  const isDefaultNote = !note || note.trim() === "" || note === "সাধারণ আয় পোস্টিং" || note === "সাধারণ ব্যয় পোস্টিং";
  const isDefaultCategory = category === "সাধারণ আয় পোস্টিং" || category === "সাধারণ ব্যয় পোস্টিং" || category === "সাধারণ";

  let mainTitle = category;
  let subtitle = isDefaultNote ? "" : note;

  if (isDefaultCategory) {
    if (!isDefaultNote) {
      mainTitle = note || "";
      subtitle = "";
    } else {
      mainTitle = category.includes("আয়") ? "অন্যান্য আয়" : "অন্যান্য ব্যয়";
    }
  }

  // If both category and note are the same, just show it as mainTitle
  if (mainTitle === subtitle) {
    subtitle = "";
  }

  return { mainTitle, subtitle };
}

interface ReportsProps {
  members: Member[];
  deposits: DepositTransaction[];
  loans: LoanTransaction[];
  incomes: IncomeTransaction[];
  expenses: ExpenseTransaction[];
  bankTransactions: BankTransaction[];
  periodLabels?: PeriodLabelsConfig;
  defaultTab?:
    | "easy_report"
    | "statement"
    | "comparison"
    | "members_summary"
    | "dual_period_savings"
    | "annual_statement";
}

export default function Reports({
  members,
  deposits,
  loans,
  incomes,
  expenses,
  bankTransactions,
  periodLabels,
  defaultTab = "easy_report",
}: ReportsProps) {
  const activePeriodLabels = periodLabels || getPeriodLabels();
  const [reportTab, setReportTab] = useState<
    "easy_report" | "statement" | "comparison" | "members_summary" | "dual_period_savings" | "annual_statement"
  >(defaultTab);

  const [easyPeriod, setEasyPeriod] = useState<"all" | "prior" | "since_12_march">("all");
  const [easyViewMode, setEasyViewMode] = useState<"grouped" | "detailed">("grouped");
  const [annualPeriod, setAnnualPeriod] = useState<"all" | "prior" | "since_12_march">("all");
  const [annualViewType, setAnnualViewType] = useState<"grouped" | "detailed">("detailed");

  const [logoUrl, setLogoUrl] = useState<string>("/icon.svg");

  useEffect(() => {
    if (defaultTab) {
      setReportTab(defaultTab);
    }
  }, [defaultTab]);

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
      <div className="border-b-2 border-[#0F213E] pb-4 mb-5 flex flex-col items-center text-center">
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 mb-3 w-full">
          {logoUrl && (
            <img
              src={logoUrl}
              alt="Logo"
              className="h-14 w-14 sm:h-16 sm:w-16 object-contain rounded-full shrink-0 bg-[#fdfdfd] p-1 border-2 border-[#C6933A]/50 shadow-xs"
              referrerPolicy="no-referrer"
            />
          )}
          <div className="text-center sm:text-left">
            <h2 className="text-lg sm:text-xl md:text-2xl font-black text-[#0F213E] leading-tight font-sans">
              অধ্যক্ষ ছৈয়দ শামশুল হুদা(রা:) স্মৃতি সংসদ
            </h2>
            <p className="text-xs text-slate-600 font-bold font-sans mt-0.5">
              সোনারগাঁও, ধামাইর হাট, রাঙ্গুনিয়া, চট্টগ্রাম।
            </p>
          </div>
        </div>
        <div className="w-full flex flex-col sm:flex-row sm:items-center sm:justify-between border-t border-dashed border-[#C6933A]/40 pt-3 mt-1 text-[11px] text-slate-600 font-sans font-bold px-2 gap-1.5">
          <span className="text-slate-700">
            বিবরণী: <strong className="text-[#0F213E] font-extrabold">{title}</strong>
            {subtitle && <span className="text-slate-500 font-medium ml-1">({subtitle})</span>}
          </span>
          <span className="text-slate-700 shrink-0">
            মুদ্রণ তারিখ: {toBanglaNumber(new Date().toLocaleDateString("bn-BD"))}
          </span>
        </div>
      </div>
    );
  };
  const [searchTerm, setSearchTerm] = useState("");
  const [sortField, setSortField] = useState<
    "id" | "name" | "savingsBalance" | "loanBalance"
  >("id");
  const [sortAsc, setSortAsc] = useState<boolean>(true);

  // Compute 3 summaries for side-by-side comparisons:
  const summaryAll = calculateSummary(
    "all",
    deposits,
    loans,
    incomes,
    expenses,
    bankTransactions,
  );
  const summaryPrior = calculateSummary(
    "prior",
    deposits,
    loans,
    incomes,
    expenses,
    bankTransactions,
  );
  const summarySince = calculateSummary(
    "since_12_march",
    deposits,
    loans,
    incomes,
    expenses,
    bankTransactions,
  );

  // Build members consolidated data
  const reportMembersData = members.map((m) => {
    const memberDeps = deposits.filter((d) => d.memberId === m.id);
    const totalDeposit = memberDeps
      .filter((d) => d.type === "deposit")
      .reduce((sum, d) => sum + d.amount, 0);
    const totalReturn = memberDeps
      .filter((d) => d.type === "return")
      .reduce((sum, d) => sum + d.amount, 0);
    const savingsBalance = totalDeposit - totalReturn;

    // Period 1 (prior to 12 March 2025)
    const p1Deps = memberDeps.filter((d) => d.period === "prior");
    const p1Deposit = p1Deps
      .filter((d) => d.type === "deposit")
      .reduce((sum, d) => sum + d.amount, 0);
    const p1Return = p1Deps
      .filter((d) => d.type === "return")
      .reduce((sum, d) => sum + d.amount, 0);
    const p1Balance = p1Deposit - p1Return;

    // Period 2 (since 12 March 2025)
    const p2Deps = memberDeps.filter((d) => d.period === "since_12_march");
    const p2Deposit = p2Deps
      .filter((d) => d.type === "deposit")
      .reduce((sum, d) => sum + d.amount, 0);
    const p2Return = p2Deps
      .filter((d) => d.type === "return")
      .reduce((sum, d) => sum + d.amount, 0);
    const p2Balance = p2Deposit - p2Return;

    const memberLoans = loans.filter((l) => l.memberId === m.id);
    const totalLoanDisbursed = memberLoans
      .filter((l) => l.type === "give")
      .reduce((sum, l) => sum + l.amount, 0);
    const totalLoanRecovered = memberLoans
      .filter((l) => l.type === "receive")
      .reduce((sum, l) => sum + l.amount, 0);
    const loanBalance = totalLoanDisbursed - totalLoanRecovered;

    return {
      member: m,
      totalDeposit,
      totalReturn,
      savingsBalance,
      p1Deposit,
      p1Return,
      p1Balance,
      p2Deposit,
      p2Return,
      p2Balance,
      totalLoanDisbursed,
      totalLoanRecovered,
      loanBalance,
    };
  });

  // Filter members based on search
  const filteredMembersData = reportMembersData.filter(
    (item) =>
      item.member.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.member.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.member.mobile.includes(searchTerm),
  );

  // Sort members based on selected column
  const sortedMembersData = [...filteredMembersData].sort((a, b) => {
    let rawA: any = a.member.id;
    let rawB: any = b.member.id;

    if (sortField === "id") {
      const numA = parseInt(a.member.id, 10);
      const numB = parseInt(b.member.id, 10);
      if (!isNaN(numA) && !isNaN(numB)) {
        return sortAsc ? numA - numB : numB - numA;
      }
      rawA = a.member.id;
      rawB = b.member.id;
    } else if (sortField === "name") {
      rawA = a.member.name;
      rawB = b.member.name;
    } else if (sortField === "savingsBalance") {
      rawA = a.savingsBalance;
      rawB = b.savingsBalance;
    } else if (sortField === "loanBalance") {
      rawA = a.loanBalance;
      rawB = b.loanBalance;
    }

    if (typeof rawA === "string" && typeof rawB === "string") {
      return sortAsc ? rawA.localeCompare(rawB) : rawB.localeCompare(rawA);
    }
    return sortAsc ? (rawA > rawB ? 1 : -1) : rawA < rawB ? 1 : -1;
  });

  // Calculate grand totals of all listed members
  const grandTotalDeposit = filteredMembersData.reduce(
    (sum, item) => sum + item.totalDeposit,
    0,
  );
  const grandTotalReturn = filteredMembersData.reduce(
    (sum, item) => sum + item.totalReturn,
    0,
  );
  const grandTotalSavingsBalance = filteredMembersData.reduce(
    (sum, item) => sum + item.savingsBalance,
    0,
  );

  const grandP1Deposit = filteredMembersData.reduce(
    (sum, item) => sum + item.p1Deposit,
    0,
  );
  const grandP1Return = filteredMembersData.reduce(
    (sum, item) => sum + item.p1Return,
    0,
  );
  const grandP1Balance = filteredMembersData.reduce(
    (sum, item) => sum + item.p1Balance,
    0,
  );

  const grandP2Deposit = filteredMembersData.reduce(
    (sum, item) => sum + item.p2Deposit,
    0,
  );
  const grandP2Return = filteredMembersData.reduce(
    (sum, item) => sum + item.p2Return,
    0,
  );
  const grandP2Balance = filteredMembersData.reduce(
    (sum, item) => sum + item.p2Balance,
    0,
  );

  const grandTotalLoanDisbursed = filteredMembersData.reduce(
    (sum, item) => sum + item.totalLoanDisbursed,
    0,
  );
  const grandTotalLoanRecovered = filteredMembersData.reduce(
    (sum, item) => sum + item.totalLoanRecovered,
    0,
  );
  const grandTotalLoanBalance = filteredMembersData.reduce(
    (sum, item) => sum + item.loanBalance,
    0,
  );

  // Toggle sorting order or toggle sorting field
  const handleSort = (
    field: "id" | "name" | "savingsBalance" | "loanBalance",
  ) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  // Export full member ledger report directly to Excel (.xlsx) matching request
  const handleExportMembersReportToExcel = () => {
    try {
      const exportData = sortedMembersData.map((item) => ({
        "সদস্য আইডি": item.member.id,
        "সদস্যের নাম": item.member.name,
        "মোবাইল নাম্বার": item.member.mobile || "",
        ঠিকানা: item.member.address || "",
        "মোট আমানত আদায়": item.totalDeposit,
        "মোট আমানত ফেরত": item.totalReturn,
        "আমানত নিট স্থিতি": item.savingsBalance,
        "মোট ঋণ গ্রহণ": item.totalLoanDisbursed,
        "মোট ঋণ পরিশোধ": item.totalLoanRecovered,
        "ঋণ নিট বকেয়া স্থিতি": item.loanBalance,
      }));

      // Add a SUM summary row at the end of Excel sheet for perfect balance audit
      exportData.push({
        "সদস্য আইডি": "মোট (TOTAL)",
        "সদস্যের নাম": `${filteredMembersData.length} জন সদস্য`,
        "মোবাইল নাম্বার": "",
        ঠিকানা: "",
        "মোট আমানত আদায়": grandTotalDeposit,
        "মোট আমানত ফেরত": grandTotalReturn,
        "আমানত নিট স্থিতি": grandTotalSavingsBalance,
        "মোট ঋণ গ্রহণ": grandTotalLoanDisbursed,
        "মোট ঋণ পরিশোধ": grandTotalLoanRecovered,
        "ঋণ নিট বকেয়া স্থিতি": grandTotalLoanBalance,
      });

      const worksheet = XLSX.utils.json_to_sheet(exportData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "সদস্য সমন্বিত খতিয়ান");
      XLSX.writeFile(
        workbook,
        `members_consolidated_ledger_${new Date().toISOString().split("T")[0]}.xlsx`,
      );
    } catch (err) {
      console.error(err);
    }
  };

  const handleExportDualPeriodSavingsReportToExcel = () => {
    try {
      const exportData = sortedMembersData.map((item) => ({
        "সদস্য আইডি": item.member.id,
        "সদস্যের নাম": item.member.name,
        "মোবাইল নাম্বার": item.member.mobile || "",
        [`১ম সময়কাল জমা (${activePeriodLabels.priorShort})`]: item.p1Deposit,
        [`১ম সময়কাল ফেরত (${activePeriodLabels.priorShort})`]: item.p1Return,
        [`১ম সময়কাল নিট সঞ্চয় (${activePeriodLabels.priorShort})`]: item.p1Balance,
        [`২য় সময়কাল জমা (${activePeriodLabels.sinceShort})`]: item.p2Deposit,
        [`২য় সময়কাল ফেরত (${activePeriodLabels.sinceShort})`]: item.p2Return,
        [`২য় সময়কাল নিট সঞ্চয় (${activePeriodLabels.sinceShort})`]: item.p2Balance,
        "সর্বমোট নিট আমানত স্থিতি": item.savingsBalance,
      }));

      // Add a SUM summary row at the end of Excel sheet for perfect balance audit
      exportData.push({
        "সদস্য আইডি": "মোট (TOTAL)",
        "সদস্যের নাম": `${filteredMembersData.length} জন সদস্য`,
        "মোবাইল নাম্বার": "",
        [`১ম সময়কাল জমা (${activePeriodLabels.priorShort})`]: grandP1Deposit,
        [`১ম সময়কাল ফেরত (${activePeriodLabels.priorShort})`]: grandP1Return,
        [`১ম সময়কাল নিট সঞ্চয় (${activePeriodLabels.priorShort})`]: grandP1Balance,
        [`২য় সময়কাল জমা (${activePeriodLabels.sinceShort})`]: grandP2Deposit,
        [`২য় সময়কাল ফেরত (${activePeriodLabels.sinceShort})`]: grandP2Return,
        [`২য় সময়কাল নিট সঞ্চয় (${activePeriodLabels.sinceShort})`]: grandP2Balance,
        "সর্বমোট নিট আমানত স্থিতি": grandTotalSavingsBalance,
      });

      const worksheet = XLSX.utils.json_to_sheet(exportData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(
        workbook,
        worksheet,
        "সদস্য দ্বিকালীন সঞ্চয় খতিয়ান",
      );
      XLSX.writeFile(
        workbook,
        `members_dual_period_savings_${new Date().toISOString().split("T")[0]}.xlsx`,
      );
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-5">
      {/* Tab Navigation for Reports */}
      <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-[#E2E7F0] pb-2.5 md:pb-0 gap-3">
        <div className="flex overflow-x-auto flex-nowrap no-scrollbar -mx-1 px-1 gap-1">
          <button
            type="button"
            onClick={() => setReportTab("easy_report")}
            className={`py-3 px-3.5 md:px-5 font-bold text-xs md:text-sm border-b-2 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 rounded-t-lg ${
              reportTab === "easy_report"
                ? "border-[#0F213E] text-[#0F213E] bg-[#FDF8EC]"
                : "border-transparent text-slate-500 hover:text-[#0F213E]"
            }`}
          >
            <PieChart className="h-4 w-4 text-[#C6933A] shrink-0" />
            <span>সহজ আয়-ব্যয় রিপোর্ট</span>
          </button>

          <button
            type="button"
            onClick={() => setReportTab("statement")}
            className={`py-3 px-3.5 md:px-5 font-bold text-xs md:text-sm border-b-2 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 rounded-t-lg ${
              reportTab === "statement"
                ? "border-[#0F213E] text-[#0F213E] bg-[#FDF8EC]"
                : "border-transparent text-slate-500 hover:text-[#0F213E]"
            }`}
          >
            <FileSpreadsheet className="h-4 w-4 shrink-0" />
            <span>আয়-ব্যয় ও আর্থিক খতিয়ান</span>
          </button>

          <button
            type="button"
            onClick={() => setReportTab("annual_statement")}
            className={`py-3 px-3.5 md:px-5 font-bold text-xs md:text-sm border-b-2 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 rounded-t-lg ${
              reportTab === "annual_statement"
                ? "border-[#0F213E] text-[#0F213E] bg-[#FDF8EC]"
                : "border-transparent text-slate-500 hover:text-[#0F213E]"
            }`}
          >
            <TrendingUp className="h-4 w-4 text-emerald-700 shrink-0" />
            <span>বার্ষিক আয়-ব্যয় বিবরণী</span>
          </button>

          <button
            type="button"
            onClick={() => setReportTab("comparison")}
            className={`py-3 px-3.5 md:px-5 font-bold text-xs md:text-sm border-b-2 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 rounded-t-lg ${
              reportTab === "comparison"
                ? "border-[#0F213E] text-[#0F213E] bg-[#FDF8EC]"
                : "border-transparent text-slate-500 hover:text-[#0F213E]"
            }`}
          >
            <ArrowRightLeft className="h-4 w-4 shrink-0" />
            <span>{activePeriodLabels.sinceShort} বনাম {activePeriodLabels.priorShort} তুলনা</span>
          </button>

          <button
            type="button"
            onClick={() => setReportTab("members_summary")}
            className={`py-3 px-3.5 md:px-5 font-bold text-xs md:text-sm border-b-2 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 rounded-t-lg ${
              reportTab === "members_summary"
                ? "border-[#0F213E] text-[#0F213E] bg-[#FDF8EC]"
                : "border-transparent text-slate-500 hover:text-[#0F213E]"
            }`}
          >
            <Users className="h-4 w-4 text-[#0F213E] shrink-0" />
            <span>সকল সদস্যের খতিয়ান সমন্বয়</span>
          </button>

          <button
            type="button"
            onClick={() => setReportTab("dual_period_savings")}
            className={`py-3 px-3.5 md:px-5 font-bold text-xs md:text-sm border-b-2 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 rounded-t-lg ${
              reportTab === "dual_period_savings"
                ? "border-[#0F213E] text-[#0F213E] bg-[#FDF8EC]"
                : "border-transparent text-slate-500 hover:text-[#0F213E]"
            }`}
          >
            <Coins className="h-4 w-4 text-[#C6933A] shrink-0" />
            <span>দ্বিকালীন সঞ্চয় খতিয়ান</span>
          </button>
        </div>

        {/* Printable Action Option Button Group */}
        <div className="print-hide flex items-center gap-2 self-start md:self-center shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center justify-center gap-1.5 min-h-[40px] py-2 px-3.5 rounded-xl bg-[#0F213E] hover:bg-[#162C4E] active:scale-95 transition-all text-white text-xs font-extrabold shadow-xs cursor-pointer whitespace-nowrap"
            title="পিডিএফ বা প্রিন্ট করুন"
          >
            <Printer className="h-3.5 w-3.5 text-[#D8A24A]" />
            <span>প্রিন্ট (PDF)</span>
          </button>
          
          <button
            type="button"
            onClick={() => {
              const activeIdMap: Record<string, string> = {
                easy_report: "print-area-easy-report",
                statement: "print-area-statement",
                comparison: "print-area-comparison",
                members_summary: "print-area-members-summary",
                dual_period_savings: "print-area-dual-period-savings",
                annual_statement: "print-area-annual-statement",
              };
              const activeId = activeIdMap[reportTab];
              const titleMap: Record<string, string> = {
                easy_report: "সহজ_আয়_ব্যয়_রিপোর্ট",
                statement: "আর্থিক_বিবরণী_রিপোর্ট",
                comparison: "তুলনামূলক_হিসাব_রিপোর্ট",
                members_summary: "সদস্য_খতিয়ান_সমন্বয়_রিপোর্ট",
                dual_period_savings: "সদস্য_দ্বিকালীন_সঞ্চয়_রিপোর্ট",
                annual_statement: "বার্ষিক_আয়_ব্যয়_বিবরণী_রিপোর্ট",
              };
              downloadElementAsImage(activeId, titleMap[reportTab]);
            }}
            className="flex items-center justify-center gap-1.5 min-h-[40px] py-2 px-3.5 rounded-xl bg-[#C6933A] hover:bg-[#B3812D] active:scale-95 transition-all text-[#0F213E] text-xs font-extrabold shadow-xs cursor-pointer whitespace-nowrap"
            title="ছবি হিসেবে ডাউনলোড করুন"
          >
            <Image className="h-3.5 w-3.5" />
            <span>ছবি (PNG)</span>
          </button>
        </div>
      </div>

      {reportTab === "easy_report" && (() => {
        const easySummary = calculateSummary(
          easyPeriod,
          deposits,
          loans,
          incomes,
          expenses,
          bankTransactions
        );

        const targetIncs =
          easyPeriod === "all" ? incomes : incomes.filter((i) => i.period === easyPeriod);
        const targetExps =
          easyPeriod === "all" ? expenses : expenses.filter((e) => e.period === easyPeriod);
        const targetBankProfits = (
          easyPeriod === "all"
            ? bankTransactions
            : bankTransactions.filter((b) => b.period === easyPeriod)
        ).filter((b) => b.type === "profit");

        // Merge any unsynced bank profit entries so all category rows sum exactly to easySummary.totalIncomes
        const existingIncIds = new Set(targetIncs.map((i) => i.id));
        const extraBankProfitIncomes: IncomeTransaction[] = targetBankProfits
          .filter((b) => !existingIncIds.has(`inc-${b.id}`))
          .map((b) => ({
            id: `inc-${b.id}`,
            category: "ব্যাংক প্রদত্ত লভ্যাংশ",
            amount: b.amount,
            date: b.date,
            period: b.period,
            note: b.note ? `${b.bankName} — ${b.note}` : `${b.bankName} (ব্যাংক প্রদত্ত লভ্যাংশ)`,
          }));

        const combinedIncomes = [...targetIncs, ...extraBankProfitIncomes];

        const cashIncomeTotal = Math.max(0, easySummary.totalIncomes - easySummary.bankProfits);
        const totalTurnover = easySummary.totalIncomes + easySummary.totalExpenses;
        const incomeRatioPct =
          totalTurnover > 0 ? Math.round((easySummary.totalIncomes / totalTurnover) * 100) : 50;
        const expenseRatioPct = totalTurnover > 0 ? 100 - incomeRatioPct : 50;
        const surplusMarginPct =
          easySummary.totalIncomes > 0
            ? Math.round((easySummary.netProfit / easySummary.totalIncomes) * 100)
            : 0;

        // Category aggregation for Income
        const incGroupMap: Record<string, { amount: number; count: number; isBankProfit: boolean }> = {};
        combinedIncomes.forEach((inc) => {
          const { mainTitle } = getCleanDisplayDetails(inc.category, inc.note);
          const isBank = isBankProfitIncomeCategory(inc.category);
          if (!incGroupMap[mainTitle]) {
            incGroupMap[mainTitle] = { amount: 0, count: 0, isBankProfit: isBank };
          }
          incGroupMap[mainTitle].amount += inc.amount;
          incGroupMap[mainTitle].count += 1;
          if (isBank) incGroupMap[mainTitle].isBankProfit = true;
        });
        const groupedIncomeRows = Object.entries(incGroupMap)
          .map(([category, info]) => ({
            category,
            amount: info.amount,
            count: info.count,
            isBankProfit: info.isBankProfit,
            pct:
              easySummary.totalIncomes > 0
                ? Math.round((info.amount / easySummary.totalIncomes) * 100)
                : 0,
          }))
          .sort((a, b) => b.amount - a.amount);

        // Category aggregation for Expense
        const expGroupMap: Record<string, { amount: number; count: number }> = {};
        targetExps.forEach((exp) => {
          const { mainTitle } = getCleanDisplayDetails(exp.category, exp.note);
          if (!expGroupMap[mainTitle]) {
            expGroupMap[mainTitle] = { amount: 0, count: 0 };
          }
          expGroupMap[mainTitle].amount += exp.amount;
          expGroupMap[mainTitle].count += 1;
        });
        const groupedExpenseRows = Object.entries(expGroupMap)
          .map(([category, info]) => ({
            category,
            amount: info.amount,
            count: info.count,
            pct:
              easySummary.totalExpenses > 0
                ? Math.round((info.amount / easySummary.totalExpenses) * 100)
                : 0,
          }))
          .sort((a, b) => b.amount - a.amount);

        const sortedDetailedIncomes = [...combinedIncomes].sort((a, b) =>
          b.date.localeCompare(a.date)
        );
        const sortedDetailedExpenses = [...targetExps].sort((a, b) =>
          b.date.localeCompare(a.date)
        );

        const periodSubtitle =
          easyPeriod === "all"
            ? activePeriodLabels.allTitle
            : easyPeriod === "prior"
            ? `${activePeriodLabels.priorTitle}${activePeriodLabels.priorDesc ? ` (${activePeriodLabels.priorDesc})` : ""}`
            : `${activePeriodLabels.sinceTitle}${activePeriodLabels.sinceDesc ? ` (${activePeriodLabels.sinceDesc})` : ""}`;

        const totalAssetsBalance =
          easySummary.endingCash + easySummary.bankBalance + easySummary.outstandingLoans;

        return (
          <div className="space-y-5">
            {/* Control Filter Row */}
            <div className="bg-white p-4 rounded-2xl shadow-xs border border-[#E2E7F0] flex flex-col lg:flex-row lg:items-center justify-between gap-4 print-hide">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <span className="text-xs font-extrabold text-[#0F213E] flex items-center gap-1.5 shrink-0">
                  <Calendar className="h-4 w-4 text-[#C6933A]" />
                  <span>হিসাব কাল:</span>
                </span>
                <div className="flex overflow-x-auto flex-nowrap no-scrollbar gap-1.5">
                  {[
                    { id: "all", label: activePeriodLabels.allShort },
                    { id: "prior", label: activePeriodLabels.priorShort },
                    { id: "since_12_march", label: activePeriodLabels.sinceShort },
                  ].map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setEasyPeriod(p.id as any)}
                      className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer whitespace-nowrap shrink-0 ${
                        easyPeriod === p.id
                          ? "bg-[#0F213E] text-white border-[#0F213E] shadow-xs"
                          : "bg-[#F7F5EE] text-slate-700 border-[#E0DAC8] hover:border-[#C6933A]"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="inline-flex rounded-xl p-1 bg-[#F7F5EE] border border-[#E0DAC8] self-start lg:self-auto">
                <button
                  type="button"
                  onClick={() => setEasyViewMode("grouped")}
                  className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    easyViewMode === "grouped"
                      ? "bg-[#0F213E] text-white shadow-xs"
                      : "text-slate-600 hover:text-[#0F213E]"
                  }`}
                >
                  খাতভিত্তিক সারসংক্ষেপ
                </button>
                <button
                  type="button"
                  onClick={() => setEasyViewMode("detailed")}
                  className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    easyViewMode === "detailed"
                      ? "bg-[#0F213E] text-white shadow-xs"
                      : "text-slate-600 hover:text-[#0F213E]"
                  }`}
                >
                  তারিখভিত্তিক বিস্তারিত ভাউচার
                </button>
              </div>
            </div>

            {/* Executive Report Sheet */}
            <div
              id="print-area-easy-report"
              className="bg-white rounded-2xl shadow-sm p-4 sm:p-6 md:p-8 border border-[#E2E7F0] space-y-6"
            >
              {renderReportHeader("সহজ আয়-ব্যয় ও তহবিল সারসংক্ষেপ রিপোর্ট", periodSubtitle)}

              {/* 4 Core KPI Summary Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 sm:p-4">
                  <span className="text-[11px] font-bold text-emerald-800 block">মোট আয় (সর্বমোট)</span>
                  <div className="text-lg sm:text-xl font-black text-emerald-950 font-sans mt-1 tabular-nums">
                    ৳ {formatBengaliCurrency(easySummary.totalIncomes)}
                  </div>
                  <div className="mt-2 pt-2 border-t border-emerald-200/70 space-y-0.5 text-[10.5px] font-semibold text-slate-600">
                    <div className="flex justify-between gap-1">
                      <span>নগদ আয়:</span>
                      <span className="font-bold text-slate-800">৳ {formatBengaliCurrency(cashIncomeTotal)}</span>
                    </div>
                    <div className="flex justify-between gap-1">
                      <span>ব্যাংক লভ্যাংশ:</span>
                      <span className="font-bold text-emerald-700">৳ {formatBengaliCurrency(easySummary.bankProfits)}</span>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3.5 sm:p-4">
                  <span className="text-[11px] font-bold text-rose-800 block">মোট ব্যয় (সর্বমোট)</span>
                  <div className="text-lg sm:text-xl font-black text-rose-950 font-sans mt-1 tabular-nums">
                    ৳ {formatBengaliCurrency(easySummary.totalExpenses)}
                  </div>
                  <div className="mt-2 pt-2 border-t border-rose-200/70 text-[10.5px] font-semibold text-slate-600">
                    মোট খরচ ভাউচার: <span className="font-bold text-rose-800">{toBanglaNumber(targetExps.length)} টি</span>
                  </div>
                </div>

                <div
                  className={`rounded-xl border p-3.5 sm:p-4 ${
                    easySummary.netProfit >= 0
                      ? "border-[#C6933A]/50 bg-[#FDF8EC]"
                      : "border-red-300 bg-red-50"
                  }`}
                >
                  <span className="text-[11px] font-bold text-[#0F213E] block">নিট আয় / উদ্বৃত্ত (লাভ)</span>
                  <div
                    className={`text-lg sm:text-xl font-black font-sans mt-1 tabular-nums ${
                      easySummary.netProfit >= 0 ? "text-[#0F213E]" : "text-red-700"
                    }`}
                  >
                    ৳ {formatBengaliCurrency(easySummary.netProfit)}
                  </div>
                  <div className="mt-2 pt-2 border-t border-[#C6933A]/30 text-[10.5px] font-semibold text-slate-600">
                    আয়ের তুলনায় উদ্বৃত্ত:{" "}
                    <span className="font-bold text-[#0F213E]">{toBanglaNumber(surplusMarginPct)}%</span>
                  </div>
                </div>

                <div className="rounded-xl border border-[#0F213E]/20 bg-[#F4F6FA] p-3.5 sm:p-4">
                  <span className="text-[11px] font-bold text-[#0F213E] block">মোট তহবিল স্থিতি</span>
                  <div className="text-lg sm:text-xl font-black text-[#0F213E] font-sans mt-1 tabular-nums">
                    ৳ {formatBengaliCurrency(totalAssetsBalance)}
                  </div>
                  <div className="mt-2 pt-2 border-t border-slate-200 text-[10.5px] font-semibold text-slate-600">
                    নগদ + ব্যাংক + এককালীন ঋণ বকেয়া
                  </div>
                </div>
              </div>

              {/* Income vs Expense Ratio Visual Bar */}
              <div className="rounded-xl border border-[#E2E7F0] bg-[#FBFBF9] p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                  <span className="text-[#0F213E]">আয় বনাম ব্যয় অনুপাত (Income vs Expense)</span>
                  <div className="flex items-center gap-4 text-[11px]">
                    <span className="text-emerald-800 font-extrabold">
                      আয়: {toBanglaNumber(incomeRatioPct)}%
                    </span>
                    <span className="text-rose-700 font-extrabold">
                      ব্যয়: {toBanglaNumber(expenseRatioPct)}%
                    </span>
                  </div>
                </div>
                <div className="w-full h-3.5 rounded-full overflow-hidden bg-slate-200 flex">
                  <div
                    className="h-full bg-emerald-600 transition-all"
                    style={{ width: `${incomeRatioPct}%` }}
                  />
                  <div
                    className="h-full bg-rose-500 transition-all"
                    style={{ width: `${expenseRatioPct}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-600 font-medium leading-relaxed">
                  নোট: ব্যাংক প্রদত্ত লভ্যাংশ সরাসরি ব্যাংক হিসাবে যুক্ত থাকে (হাতে নগদে যুক্ত হয় না)। শুধুমাত্র ব্যাংক থেকে উত্তোলন করলে তা হাতে নগদে আসে।
                </p>
              </div>

              {/* Side-by-Side Category Breakdown */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Income Categories */}
                <div className="rounded-xl border border-[#E2E7F0] overflow-hidden">
                  <div className="bg-[#0F213E] text-white px-4 py-3 flex items-center justify-between">
                    <h4 className="text-xs sm:text-sm font-extrabold">আয়ের খাতসমূহ (মোট ও %)</h4>
                    <span className="text-xs font-bold text-[#D8A24A]">
                      {toBanglaNumber(groupedIncomeRows.length)} টি খাত
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#F4F6FA] text-[#0F213E] border-b border-[#E2E7F0] text-[11px] font-bold">
                          <th className="py-2.5 px-3">খাতের নাম</th>
                          <th className="py-2.5 px-2 text-center w-16">অংশ (%)</th>
                          <th className="py-2.5 px-3 text-right w-28">পরিমাণ (৳)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {groupedIncomeRows.length === 0 ? (
                          <tr>
                            <td colSpan={3} className="py-6 text-center text-slate-400">
                              কোনো আয়ের তথ্য পাওয়া যায়নি।
                            </td>
                          </tr>
                        ) : (
                          groupedIncomeRows.map((row, idx) => (
                            <tr key={idx} className="hover:bg-slate-50/70">
                              <td className="py-2.5 px-3">
                                <div className="font-bold text-slate-900 flex flex-wrap items-center gap-1.5">
                                  <span>{row.category}</span>
                                  {row.isBankProfit && (
                                    <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300">
                                      ব্যাংক জমায় যুক্ত
                                    </span>
                                  )}
                                </div>
                                <div className="w-full bg-slate-100 h-1.5 rounded-full mt-1.5 overflow-hidden">
                                  <div
                                    className="bg-emerald-600 h-full rounded-full"
                                    style={{ width: `${Math.max(4, row.pct)}%` }}
                                  />
                                </div>
                              </td>
                              <td className="py-2.5 px-2 text-center font-bold text-slate-600 tabular-nums">
                                {toBanglaNumber(row.pct)}%
                              </td>
                              <td className="py-2.5 px-3 text-right font-extrabold text-emerald-800 tabular-nums">
                                ৳ {formatBengaliCurrency(row.amount)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                      <tfoot className="bg-emerald-50/70 border-t-2 border-emerald-700 font-black text-emerald-950">
                        <tr>
                          <td className="py-3 px-3" colSpan={2}>
                            সর্বমোট আয়
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums">
                            ৳ {formatBengaliCurrency(easySummary.totalIncomes)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>

                {/* Expense Categories */}
                <div className="rounded-xl border border-[#E2E7F0] overflow-hidden">
                  <div className="bg-[#0F213E] text-white px-4 py-3 flex items-center justify-between">
                    <h4 className="text-xs sm:text-sm font-extrabold">ব্যয়ের খাতসমূহ (মোট ও %)</h4>
                    <span className="text-xs font-bold text-[#D8A24A]">
                      {toBanglaNumber(groupedExpenseRows.length)} টি খাত
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#F4F6FA] text-[#0F213E] border-b border-[#E2E7F0] text-[11px] font-bold">
                          <th className="py-2.5 px-3">খাতের নাম</th>
                          <th className="py-2.5 px-2 text-center w-16">অংশ (%)</th>
                          <th className="py-2.5 px-3 text-right w-28">পরিমাণ (৳)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {groupedExpenseRows.length === 0 ? (
                          <tr>
                            <td colSpan={3} className="py-6 text-center text-slate-400">
                              কোনো ব্যয়ের তথ্য পাওয়া যায়নি।
                            </td>
                          </tr>
                        ) : (
                          groupedExpenseRows.map((row, idx) => (
                            <tr key={idx} className="hover:bg-slate-50/70">
                              <td className="py-2.5 px-3">
                                <div className="font-bold text-slate-900">{row.category}</div>
                                <div className="w-full bg-slate-100 h-1.5 rounded-full mt-1.5 overflow-hidden">
                                  <div
                                    className="bg-rose-500 h-full rounded-full"
                                    style={{ width: `${Math.max(4, row.pct)}%` }}
                                  />
                                </div>
                              </td>
                              <td className="py-2.5 px-2 text-center font-bold text-slate-600 tabular-nums">
                                {toBanglaNumber(row.pct)}%
                              </td>
                              <td className="py-2.5 px-3 text-right font-extrabold text-rose-700 tabular-nums">
                                ৳ {formatBengaliCurrency(row.amount)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                      <tfoot className="bg-rose-50/70 border-t-2 border-rose-700 font-black text-rose-950">
                        <tr>
                          <td className="py-3 px-3" colSpan={2}>
                            সর্বমোট ব্যয়
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums">
                            ৳ {formatBengaliCurrency(easySummary.totalExpenses)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              </div>

              {/* Optional Detailed Vouchers View */}
              {easyViewMode === "detailed" && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-2">
                  <div className="rounded-xl border border-[#E2E7F0] overflow-hidden">
                    <div className="bg-[#FDF8EC] border-b border-[#E0DAC8] px-4 py-2.5 font-extrabold text-xs text-[#0F213E]">
                      তারিখভিত্তিক বিস্তারিত আয়ের তালিকা ({toBanglaNumber(sortedDetailedIncomes.length)} টি)
                    </div>
                    <div className="overflow-x-auto max-h-80">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-50 text-slate-600 border-b border-slate-200 text-[11px]">
                            <th className="py-2 px-3">তারিখ</th>
                            <th className="py-2 px-3">বিবরণ</th>
                            <th className="py-2 px-3 text-right">টাকা</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {sortedDetailedIncomes.map((inc) => {
                            const { mainTitle, subtitle } = getCleanDisplayDetails(inc.category, inc.note);
                            return (
                              <tr key={inc.id}>
                                <td className="py-2 px-3 whitespace-nowrap text-slate-600">
                                  {formatBengaliDate(inc.date)}
                                </td>
                                <td className="py-2 px-3">
                                  <div className="font-bold text-slate-900">{mainTitle}</div>
                                  {subtitle && (
                                    <div className="text-[10.5px] text-slate-500">{subtitle}</div>
                                  )}
                                </td>
                                <td className="py-2 px-3 text-right font-bold text-emerald-800 whitespace-nowrap">
                                  ৳ {formatBengaliCurrency(inc.amount)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#E2E7F0] overflow-hidden">
                    <div className="bg-[#FDF8EC] border-b border-[#E0DAC8] px-4 py-2.5 font-extrabold text-xs text-[#0F213E]">
                      তারিখভিত্তিক বিস্তারিত ব্যয়ের তালিকা ({toBanglaNumber(sortedDetailedExpenses.length)} টি)
                    </div>
                    <div className="overflow-x-auto max-h-80">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-50 text-slate-600 border-b border-slate-200 text-[11px]">
                            <th className="py-2 px-3">তারিখ</th>
                            <th className="py-2 px-3">বিবরণ</th>
                            <th className="py-2 px-3 text-right">টাকা</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {sortedDetailedExpenses.map((exp) => {
                            const { mainTitle, subtitle } = getCleanDisplayDetails(exp.category, exp.note);
                            return (
                              <tr key={exp.id}>
                                <td className="py-2 px-3 whitespace-nowrap text-slate-600">
                                  {formatBengaliDate(exp.date)}
                                </td>
                                <td className="py-2 px-3">
                                  <div className="font-bold text-slate-900">{mainTitle}</div>
                                  {subtitle && (
                                    <div className="text-[10.5px] text-slate-500">{subtitle}</div>
                                  )}
                                </td>
                                <td className="py-2 px-3 text-right font-bold text-rose-700 whitespace-nowrap">
                                  ৳ {formatBengaliCurrency(exp.amount)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* 4-Box Fund & Capital Reconciliation Proof */}
              <div className="rounded-2xl border-2 border-[#0F213E]/15 bg-[#F7F5EE]/70 p-4 sm:p-5 space-y-3">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-[#0F213E]">
                  <CheckCircle2 className="h-4.5 w-4.5 text-[#C6933A] shrink-0" />
                  <span>প্রতিষ্ঠানের তহবিল ও মূলধন মিলকরণ (Fund & Capital Proof)</span>
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="bg-white rounded-xl border border-[#E2E7F0] p-3">
                    <span className="text-[10.5px] font-bold text-slate-500 block">১. হাতে নগদ স্থিতি</span>
                    <span className="text-sm sm:text-base font-black text-[#0F213E] tabular-nums mt-0.5 block">
                      ৳ {formatBengaliCurrency(easySummary.endingCash)}
                    </span>
                  </div>
                  <div className="bg-white rounded-xl border border-[#E2E7F0] p-3">
                    <span className="text-[10.5px] font-bold text-slate-500 block">২. ব্যাংক জমা (লভ্যাংশসহ)</span>
                    <span className="text-sm sm:text-base font-black text-emerald-800 tabular-nums mt-0.5 block">
                      ৳ {formatBengaliCurrency(easySummary.bankBalance)}
                    </span>
                  </div>
                  <div className="bg-white rounded-xl border border-[#E2E7F0] p-3">
                    <span className="text-[10.5px] font-bold text-slate-500 block">৩. এককালীন ঋণ বকেয়া</span>
                    <span className="text-sm sm:text-base font-black text-blue-900 tabular-nums mt-0.5 block">
                      ৳ {formatBengaliCurrency(easySummary.outstandingLoans)}
                    </span>
                  </div>
                  <div className="bg-[#0F213E] text-white rounded-xl p-3">
                    <span className="text-[10.5px] font-bold text-[#D8A24A] block">৪. সঞ্চয় + নিট আয় = মোট মূলধন</span>
                    <span className="text-sm sm:text-base font-black text-white tabular-nums mt-0.5 block">
                      ৳ {formatBengaliCurrency(easySummary.netCapital)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {reportTab === "statement" && (
        // Auto Income Statement & Ledger sheet
        <div className="space-y-6">
          <div className="bg-white rounded-2xl shadow-sm p-4 sm:p-6 border border-[#E2E7F0]" id="print-area-statement">
            {renderReportHeader(
              "আয়-ব্যয় ও আর্থিক খতিয়ান বিবরণী",
              "সকল খতিয়ান হতে গাণিতিকভাবে বিন্যস্ত রিয়াল-টাইম প্রতিবেদন ও নীট মূলধন স্থিতি"
            )}

            {/* Income statement elements breakdown */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
              {/* Income & Expense Section */}
              <div className="space-y-4">
                <h4 className="text-sm font-bold bg-[#F4F6FA] text-[#0F213E] p-2.5 rounded-lg flex items-center justify-between border-l-4 border-[#0F213E]">
                  <span>১। পরিচালন আয়-ব্যয় খতিয়ান (Income Statement)</span>
                  <span>(১)</span>
                </h4>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse border-2 border-slate-300">
                    <tbody className="text-xs text-slate-800 font-sans">
                      <tr className="bg-emerald-50/10 border border-slate-200">
                        <td className="py-2.5 px-3.5 font-bold text-slate-900 border border-slate-200 text-[13px]">
                          ১.১ মোট অর্জিত আয় (সদস্য ফি, অনুদান ইত্যাদি)
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-black text-emerald-800 border border-slate-200 text-[13px]">
                          {formatBengaliCurrency(summaryAll.totalIncomes)}
                        </td>
                      </tr>
                      <tr className="text-stone-600 bg-stone-100/5 border border-slate-200">
                        <td className="py-2 px-3.5 pl-8 border border-slate-200 text-[12px] font-medium">
                          - এর মধ্যে {activePeriodLabels.priorShort} আয়ের খাত
                        </td>
                        <td className="py-2 px-3.5 text-right border border-slate-200 text-[12px] font-medium">
                          {formatBengaliCurrency(summaryPrior.totalIncomes)}
                        </td>
                      </tr>
                      <tr className="text-stone-600 bg-stone-100/5 border border-slate-200">
                        <td className="py-2 px-3.5 pl-8 border border-slate-200 text-[12px] font-medium">
                          - এর মধ্যে {activePeriodLabels.sinceShort} আয়ের খাত
                        </td>
                        <td className="py-2 px-3.5 text-right border border-slate-200 text-[12px] font-medium">
                          {formatBengaliCurrency(summarySince.totalIncomes)}
                        </td>
                      </tr>
                      <tr className="border border-slate-200">
                        <td className="py-2.5 px-3.5 font-bold text-slate-900 border border-slate-200 text-[13px]">
                          ১.২ মোট পরিচালন ব্যয় (অফিস ও চা-নাস্তা খরচ)
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-black text-red-600 border border-slate-200 text-[13px]">
                          ({formatBengaliCurrency(summaryAll.totalExpenses)})
                        </td>
                      </tr>
                      <tr className="text-stone-600 bg-stone-100/5 border border-slate-200">
                        <td className="py-2 px-3.5 pl-8 border border-slate-200 text-[12px] font-medium">
                          - এর মধ্যে {activePeriodLabels.priorShort} ব্যয়ের খাত
                        </td>
                        <td className="py-2 px-3.5 text-right border border-slate-200 text-[12px] font-medium">
                          ({formatBengaliCurrency(summaryPrior.totalExpenses)})
                        </td>
                      </tr>
                      <tr className="text-stone-600 bg-stone-100/5 border border-slate-200">
                        <td className="py-2 px-3.5 pl-8 border border-slate-200 text-[12px] font-medium">
                          - এর মধ্যে {activePeriodLabels.sinceShort} ব্যয়ের খাত
                        </td>
                        <td className="py-2 px-3.5 text-right border border-slate-200 text-[12px] font-medium">
                          ({formatBengaliCurrency(summarySince.totalExpenses)})
                        </td>
                      </tr>
                      <tr className="bg-emerald-50/50 font-bold border-2 border-stone-300">
                        <td className="py-3 px-3.5 text-[#0F213E] font-black text-[13.5px] border border-slate-200">
                          সমিতির নিট লাভ (Net Profit)
                        </td>
                        <td className="py-3 px-3.5 text-right text-emerald-800 border border-slate-200 text-[14.5px] font-extrabold">
                          {formatBengaliCurrency(summaryAll.netProfit)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Assets and Capital summary state */}
              <div className="space-y-4">
                <h4 className="text-sm font-bold bg-[#FDF8EC] text-[#0F213E] p-2.5 rounded-lg flex items-center justify-between border-l-4 border-[#C6933A]">
                  <span>
                    ২। মূলধন ও দায় খতিয়ান (Capital & Balancing Statement)
                  </span>
                  <span>(২)</span>
                </h4>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse border-2 border-slate-300">
                    <tbody className="text-xs text-slate-800 font-sans">
                      <tr className="border border-slate-200">
                        <td className="py-2.5 px-3.5 font-bold text-slate-900 border border-slate-200 text-[13px]">
                          ২.১ সদস্যদের মোট আমানত আদায় (+)
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-semibold text-slate-800 border border-slate-200 text-[13px]">
                          {formatBengaliCurrency(summaryAll.totalDeposits)}
                        </td>
                      </tr>
                      <tr className="border border-slate-200">
                        <td className="py-2.5 px-3.5 font-bold text-slate-900 border border-slate-200 text-[13px]">
                          ২.২ সদস্যদের মোট আমানত ফেরত (-)
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-semibold text-red-600 border border-slate-200 text-[13px]">
                          ({formatBengaliCurrency(summaryAll.totalReturns)})
                        </td>
                      </tr>
                      <tr className="text-slate-900 bg-stone-100/5 border border-slate-200">
                        <td className="py-2.5 px-3.5 pl-8 border border-slate-200 text-[12.5px] font-black">
                          সমিতি সঞ্চয় নিট ব্যালেন্স
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-black text-slate-900 border border-slate-200 text-[13px]">
                          {formatBengaliCurrency(summaryAll.netDeposits)}
                        </td>
                      </tr>
                      <tr className="border border-slate-200">
                        <td className="py-2.5 px-3.5 font-bold text-slate-900 border border-slate-200 text-[13px]">
                          ২.৩ সমিতি বকেয়া এককালীন ঋণ (আউটস্ট্যান্ডিং)
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-semibold text-blue-800 border border-slate-200 text-[13px]">
                          {formatBengaliCurrency(summaryAll.outstandingLoans)}
                        </td>
                      </tr>
                      <tr className="bg-amber-100/45 font-bold border-2 border-slate-300">
                        <td className="py-3 px-3.5 text-amber-950 font-black text-[13.5px] border border-slate-200">
                          প্রতিষ্ঠানের নীট মূলধন স্থিতি
                        </td>
                        <td className="py-3 px-3.5 text-right text-amber-950 font-black text-[14.5px] border border-slate-200">
                          {formatBengaliCurrency(summaryAll.netCapital)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>

          {/* Reconciliation proof - balance should match Cash in hand + Loan + Bank */}
          <div className="mt-8 p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="h-5 w-5 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-bold text-slate-900">
                  ডাবল এন্ট্রি ব্যালেন্স শীট মিলকরণ প্রুফ:
                </h4>
              </div>
            </div>
            <div className="bg-white p-3 rounded-lg border border-slate-200 text-right shrink-0">
              <span className="text-[10px] text-gray-500">
                নিট সম্পত্তি (ক্যাশ + ব্যাংক + লোন outstanding) ={" "}
              </span>
              <span className="text-sm font-bold font-mono text-emerald-800 block mt-1">
                {formatBengaliCurrency(
                  summaryAll.endingCash +
                    summaryAll.bankBalance +
                    summaryAll.outstandingLoans,
                )}
              </span>
            </div>
          </div>
        </div>
      )}

      {reportTab === "annual_statement" && (() => {
        const annualSummary = calculateSummary(
          annualPeriod,
          deposits,
          loans,
          incomes,
          expenses,
          bankTransactions,
        );
        
        const periodIncomes = annualPeriod === "all" ? incomes : incomes.filter(i => i.period === annualPeriod);
        const periodExpenses = annualPeriod === "all" ? expenses : expenses.filter(e => e.period === annualPeriod);

        // Grouping logic for "grouped" view vs "detailed" view:
        let displayIncomes: { id: string; category: string; amount: number; date: string; note?: string }[] = [];
        let displayExpenses: { id: string; category: string; amount: number; date: string; note?: string }[] = [];

        if (annualViewType === "grouped") {
          // Group incomes by category
          const incMap: Record<string, number> = {};
          periodIncomes.forEach(inc => {
            const { mainTitle } = getCleanDisplayDetails(inc.category, inc.note);
            incMap[mainTitle] = (incMap[mainTitle] || 0) + inc.amount;
          });
          displayIncomes = Object.keys(incMap).map((cat, index) => ({
            id: `grp-inc-${index}`,
            category: cat,
            amount: incMap[cat],
            date: "-", // no single date for grouped
            note: ""
          }));

          // Group expenses by category
          const expMap: Record<string, number> = {};
          periodExpenses.forEach(exp => {
            const { mainTitle } = getCleanDisplayDetails(exp.category, exp.note);
            expMap[mainTitle] = (expMap[mainTitle] || 0) + exp.amount;
          });
          displayExpenses = Object.keys(expMap).map((cat, index) => ({
            id: `grp-exp-${index}`,
            category: cat,
            amount: expMap[cat],
            date: "-", // no single date for grouped
            note: ""
          }));
        } else {
          // Detailed list sorted by date
          displayIncomes = [...periodIncomes]
            .sort((a, b) => a.date.localeCompare(b.date))
            .map(inc => {
              const { mainTitle, subtitle } = getCleanDisplayDetails(inc.category, inc.note);
              return {
                id: inc.id,
                category: mainTitle,
                amount: inc.amount,
                date: inc.date,
                note: subtitle
              };
            });
            
          displayExpenses = [...periodExpenses]
            .sort((a, b) => a.date.localeCompare(b.date))
            .map(exp => {
              const { mainTitle, subtitle } = getCleanDisplayDetails(exp.category, exp.note);
              return {
                id: exp.id,
                category: mainTitle,
                amount: exp.amount,
                date: exp.date,
                note: subtitle
              };
            });
        }

        return (
          <div className="space-y-6">
            {/* Control Panel / Filter Row */}
            <div className="bg-white p-5 rounded-xl shadow-xs border border-emerald-100 flex flex-col lg:flex-row lg:items-center justify-between gap-6 print-hide">
              <div className="flex flex-col md:flex-row items-start md:items-center gap-5">
                {/* Period Filter */}
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-800 shrink-0">
                    <Calendar className="h-5 w-5" />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-500 block mb-0.5">হিসাব কাল নির্বাচন করুন:</label>
                    <select
                      value={annualPeriod}
                      onChange={(e) => setAnnualPeriod(e.target.value as any)}
                      className="bg-stone-50 border border-emerald-200 text-stone-900 rounded-lg py-1.5 px-3 text-sm font-sans font-bold focus:ring-1 focus:ring-emerald-500 focus:outline-none cursor-pointer hover:bg-stone-100/50"
                    >
                      <option value="all">{activePeriodLabels.allTitle}</option>
                      <option value="prior">{activePeriodLabels.priorTitle}</option>
                      <option value="since_12_march">{activePeriodLabels.sinceTitle}</option>
                    </select>
                  </div>
                </div>

                {/* View Type Filter */}
                <div className="flex items-center gap-3 border-t md:border-t-0 md:border-l border-[#E2E7F0] pt-3 md:pt-0 md:pl-5">
                  <div className="h-10 w-10 rounded-lg bg-[#FDF8EC] flex items-center justify-center text-[#C6933A] shrink-0">
                    <TrendingUp className="h-5 w-5" />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-500 block mb-1">বিবরণীর ধরণ (View Mode):</label>
                    <div className="inline-flex rounded-lg p-0.5 bg-stone-100 border border-stone-200">
                      <button
                        type="button"
                        onClick={() => setAnnualViewType("grouped")}
                        className={`py-1 px-3.5 text-xs font-bold rounded-md transition-all cursor-pointer ${
                          annualViewType === "grouped"
                            ? "bg-white text-[#0F213E] shadow-xs"
                            : "text-stone-500 hover:text-stone-800"
                        }`}
                      >
                        খাত ভিত্তিক সারসংক্ষেপ (সংক্ষিপ্ত)
                      </button>
                      <button
                        type="button"
                        onClick={() => setAnnualViewType("detailed")}
                        className={`py-1 px-3.5 text-xs font-bold rounded-md transition-all cursor-pointer ${
                          annualViewType === "detailed"
                            ? "bg-white text-[#0F213E] shadow-xs"
                            : "text-stone-500 hover:text-stone-800"
                        }`}
                      >
                        তারিখ অনুযায়ী বিস্তারিত
                      </button>
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="text-xs text-stone-600 leading-relaxed max-w-md bg-[#F7F5EE] p-3 rounded-lg border border-[#E0DAC8] font-medium">
                💡 <strong className="text-[#0F213E] font-bold">ডিজাইন ও কার্যকারিতা:</strong> এই বিবরণীটি আপনার দেয়া ছবির লেজার খাতার অনুকরণে তৈরি করা হয়েছে। আপনি এটিকে সুন্দরভাবে <strong>"ছবি (PNG)"</strong> বা <strong>"প্রিন্ট (PDF)"</strong> বাটনে ক্লিক করে সংগ্রহ বা সংরক্ষণ করতে পারবেন।
              </div>
            </div>

            {/* Printable Ledger Sheet Container */}
            <div className="bg-white rounded-2xl shadow-md p-4 sm:p-6 md:p-10 border border-[#E2E7F0] max-w-4xl mx-auto" id="print-area-annual-statement">
              {renderReportHeader(
                "বার্ষিক আয়-ব্যয় বিবরণী",
                `হিসাব কাল: ${
                  annualPeriod === "all"
                    ? activePeriodLabels.allTitle
                    : annualPeriod === "prior"
                    ? activePeriodLabels.priorTitle
                    : activePeriodLabels.sinceTitle
                }`
              )}

              {/* Ledger Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse border-2 border-[#0F213E]">
                  <thead>
                    <tr className="bg-[#0F213E] text-white text-xs md:text-sm font-sans">
                      <th className="border border-[#1E355A] py-3 px-2 text-center font-black w-12">ক্রমিক</th>
                      <th className="border border-[#1E355A] py-3 px-3 text-center font-black w-24">তারিখ</th>
                      <th className="border border-[#1E355A] py-3 px-4 font-black">বিবরণ</th>
                      <th className="border border-[#1E355A] py-3 px-3 text-right font-black w-28">টাকা</th>
                      <th className="border border-[#1E355A] py-3 px-3 text-right font-black w-28">উপ-মোট</th>
                      <th className="border border-[#1E355A] py-3 px-3 text-right font-black w-32">মোট টাকা</th>
                    </tr>
                  </thead>
                  <tbody className="text-[12.5px] text-stone-800 font-sans leading-relaxed">
                    {/* Row 1: Net Deposits/Savings */}
                    <tr className="border border-slate-300 hover:bg-slate-50">
                      <td className="border border-slate-300 py-2.5 px-2 text-center font-bold">১</td>
                      <td className="border border-slate-300 py-2.5 px-3 text-center text-stone-400 font-medium">-</td>
                      <td className="border border-slate-300 py-2.5 px-4 font-bold text-stone-900">মোট আদায়কৃত আমানত (সঞ্চয়)</td>
                      <td className="border border-slate-300 py-2.5 px-3 text-center text-stone-400 font-medium">-</td>
                      <td className="border border-slate-300 py-2.5 px-3 text-center text-stone-400 font-medium">-</td>
                      <td className="border border-slate-300 py-2.5 px-3 text-right font-bold text-stone-950 bg-[#F7F5EE]/50">
                        ৳ {formatBengaliCurrency(annualSummary.netDeposits)}
                      </td>
                    </tr>

                    {/* Section (খ): Incomes */}
                    <tr className="border border-slate-300 bg-[#F4F6FA] font-black">
                      <td className="border border-slate-300 py-2 px-2 text-center"></td>
                      <td className="border border-slate-300 py-2 px-3 text-center"></td>
                      <td className="border border-slate-300 py-2.5 px-4 text-[#0F213E] font-bold text-[13px]" colSpan={4}>
                        (খ) আয় সমূহ:
                      </td>
                    </tr>

                    {(() => {
                      return (
                        <>
                          {displayIncomes.length === 0 ? (
                            <tr className="border border-slate-300">
                              <td className="border border-slate-300 py-2 px-2 text-center font-medium text-stone-400">-</td>
                              <td className="border border-slate-300 py-2 px-3 text-center font-medium text-stone-400">-</td>
                              <td className="border border-slate-300 py-2 px-4 text-stone-400 italic" colSpan={4}>
                                এই সময়ের মধ্যে কোনো আয়ের খতিয়ান পাওয়া যায়নি।
                              </td>
                            </tr>
                          ) : (
                            displayIncomes.map((income, idx) => (
                              <tr key={income.id} className="border border-slate-300 hover:bg-slate-50/70">
                                <td className="border border-slate-300 py-2.5 px-2 text-center font-bold text-stone-600">
                                  {toBanglaNumber(idx + 2)}
                                </td>
                                <td className="border border-slate-300 py-2.5 px-3 text-center whitespace-nowrap text-stone-600 font-medium">
                                  {income.date === "-" ? "-" : formatBengaliDate(income.date)}
                                </td>
                                <td className="border border-slate-300 py-2.5 px-4 text-stone-800 font-medium">
                                  <div className="font-bold text-stone-900">{income.category}</div>
                                  {income.note && (
                                    <div className="text-xs text-stone-500 font-sans font-medium mt-0.5">{income.note}</div>
                                  )}
                                </td>
                                <td className="border border-slate-300 py-2.5 px-3 text-right text-emerald-800 font-bold">
                                  ৳ {formatBengaliCurrency(income.amount)}
                                </td>
                                <td className="border border-slate-300 py-2.5 px-3 text-center text-stone-400 font-medium">-</td>
                                <td className="border border-slate-300 py-2.5 px-3 text-center text-stone-400 font-medium">-</td>
                              </tr>
                            ))
                          )}

                          {/* Income total sub-row */}
                          <tr className="border-2 border-[#0F213E] bg-emerald-50/40 font-bold">
                            <td className="border border-slate-300 py-3 px-2 text-center"></td>
                            <td className="border border-slate-300 py-3 px-3 text-center"></td>
                            <td className="border border-slate-300 py-3 px-4 text-right text-stone-800 font-bold" colSpan={2}>
                              মোট আয়
                            </td>
                            <td className="border border-slate-300 py-3 px-3 text-right font-black text-emerald-900 text-[13px] bg-emerald-100/50">
                              ৳ {formatBengaliCurrency(annualSummary.totalIncomes)}
                            </td>
                            <td className="border border-slate-300 py-3 px-3 text-center text-stone-400 font-medium">-</td>
                          </tr>
                        </>
                      );
                    })()}

                    {/* Section (গ): Expenses */}
                    <tr className="border border-slate-300 bg-rose-50/50 font-black">
                      <td className="border border-slate-300 py-2 px-2 text-center"></td>
                      <td className="border border-slate-300 py-2 px-3 text-center"></td>
                      <td className="border border-slate-300 py-2.5 px-4 text-red-900 font-bold text-[13px]" colSpan={4}>
                        (গ) ব্যয় সমূহ:
                      </td>
                    </tr>

                    {(() => {
                      const expenseStartSerial = 2 + displayIncomes.length;

                      return (
                        <>
                          {displayExpenses.length === 0 ? (
                            <tr className="border border-slate-300">
                              <td className="border border-slate-300 py-2 px-2 text-center font-medium text-stone-400">-</td>
                              <td className="border border-slate-300 py-2 px-3 text-center font-medium text-stone-400">-</td>
                              <td className="border border-slate-300 py-2 px-4 text-stone-400 italic" colSpan={4}>
                                এই সময়ের মধ্যে কোনো ব্যয়ের খতিয়ান পাওয়া যায়নি।
                              </td>
                            </tr>
                          ) : (
                            displayExpenses.map((expense, idx) => (
                              <tr key={expense.id} className="border border-slate-300 hover:bg-stone-50/50">
                                <td className="border border-slate-300 py-2.5 px-2 text-center font-bold text-stone-600">
                                  {toBanglaNumber(expenseStartSerial + idx)}
                                </td>
                                <td className="border border-slate-300 py-2.5 px-3 text-center whitespace-nowrap text-stone-600 font-medium">
                                  {expense.date === "-" ? "-" : formatBengaliDate(expense.date)}
                                </td>
                                <td className="border border-slate-300 py-2.5 px-4 text-stone-800 font-medium">
                                  <div className="font-bold text-stone-900">{expense.category}</div>
                                  {expense.note && (
                                    <div className="text-xs text-stone-500 font-sans font-medium mt-0.5">{expense.note}</div>
                                  )}
                                </td>
                                <td className="border border-slate-300 py-2.5 px-3 text-right text-red-700 font-bold">
                                  ৳ {formatBengaliCurrency(expense.amount)}
                                </td>
                                <td className="border border-slate-300 py-2.5 px-3 text-center text-stone-400 font-medium">-</td>
                                <td className="border border-slate-300 py-2.5 px-3 text-center text-stone-400 font-medium">-</td>
                              </tr>
                            ))
                          )}

                          {/* Expense total sub-row */}
                          <tr className="border-2 border-[#0F213E] bg-red-50/30 font-bold">
                            <td className="border border-slate-300 py-3 px-2 text-center"></td>
                            <td className="border border-slate-300 py-3 px-3 text-center"></td>
                            <td className="border border-slate-300 py-3 px-4 text-right text-stone-800 font-bold" colSpan={2}>
                              মোট ব্যয়
                            </td>
                            <td className="border border-slate-300 py-3 px-3 text-right font-black text-red-900 text-[13px] bg-red-100/30">
                              ৳ {formatBengaliCurrency(annualSummary.totalExpenses)}
                            </td>
                            <td className="border border-slate-300 py-3 px-3 text-center text-stone-400 font-medium">-</td>
                          </tr>
                        </>
                      );
                    })()}

                    {/* Net Profit Row */}
                    <tr className="border-2 border-[#0F213E] font-black bg-emerald-50/40">
                      <td className="border border-slate-300 py-4 px-2 text-center"></td>
                      <td className="border border-slate-300 py-4 px-3 text-center"></td>
                      <td className="border border-slate-300 py-4 px-4 text-stone-900 font-black text-[13.5px]" colSpan={3}>
                        নীট মুনাফা (Net Profit)
                      </td>
                      <td className="border border-slate-300 py-4 px-3 text-right font-black text-[#0F213E] text-[15px] bg-emerald-50/70">
                        <span className="inline-block border-b-4 border-double border-[#0F213E] pb-1.5 pt-1">
                          ৳ {formatBengaliCurrency(annualSummary.netProfit)}
                        </span>
                      </td>
                    </tr>

                    {/* Net Capital Row */}
                    <tr className="border-2 border-[#0F213E] font-black bg-[#FDF8EC]">
                      <td className="border border-slate-300 py-4 px-2 text-center"></td>
                      <td className="border border-slate-300 py-4 px-3 text-center"></td>
                      <td className="border border-slate-300 py-4 px-4 text-stone-900 font-black text-[13.5px]" colSpan={3}>
                        নীট মূলধন স্থিতি
                      </td>
                      <td className="border border-slate-300 py-4 px-3 text-right font-black text-[#0F213E] text-[15.5px] bg-[#FDF8EC]">
                        <span className="inline-block border-b-4 border-double border-[#C6933A] pb-1.5 pt-1">
                          ৳ {formatBengaliCurrency(annualSummary.netCapital)}
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Dynamic Footer Signatures */}
              <div className="mt-14 sm:mt-20 flex justify-between items-center gap-4 px-2 sm:px-8 text-xs font-bold text-stone-700">
                <div className="text-center w-36 sm:w-48">
                  <div className="w-full border-b border-stone-400 mb-2"></div>
                  <p className="font-sans">ক্যাশিয়ার স্বাক্ষর</p>
                </div>
                <div className="text-center w-36 sm:w-48">
                  <div className="w-full border-b border-stone-400 mb-2"></div>
                  <p className="font-sans">সাধারণ সম্পাদক</p>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {reportTab === "comparison" && (
        // Side-by-Side Comparison of 12 March 2025 vs Prior Ledger
        <div className="space-y-6">
          <div className="bg-white rounded-2xl shadow-sm p-4 sm:p-6 border border-[#E2E7F0]" id="print-area-comparison">
            {renderReportHeader(
              `${activePeriodLabels.priorShort} ও ${activePeriodLabels.sinceShort} তুলনামূলক হিসাব খতিয়ান সমন্বয় বিবরণী`,
              `${activePeriodLabels.priorTitle} ও ${activePeriodLabels.sinceTitle} এর তুলনামূলক অবস্থান`
            )}
            
            <p className="text-xs text-stone-500 mb-4 font-medium print-hide">
              💡 নিচের তালিকাটি "{activePeriodLabels.priorTitle}" এবং "{activePeriodLabels.sinceTitle}" এর কার্যক্রম পৃথকভাবে এবং যৌথভাবে ফুটিয়ে তুলেছে।
            </p>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse border-2 border-slate-300">
                  <thead>
                    <tr className="bg-slate-100/80 text-slate-700 text-[13px] uppercase border-b-2 border-slate-300">
                      <th className="py-3 px-4 border border-slate-300 font-bold">
                        আর্থিক হিসাবের শিরোনাম (Ledger Item Name)
                      </th>
                      <th className="py-3 px-4 text-center border border-slate-300 bg-stone-100 text-stone-900 font-extrabold">
                        ১। {activePeriodLabels.priorTitle}
                      </th>
                      <th className="py-3 px-4 text-center border border-slate-300 bg-amber-50 text-amber-950 font-extrabold">
                        ২। {activePeriodLabels.sinceTitle}
                      </th>
                      <th className="py-3 px-4 text-center border border-slate-300 bg-[#0F213E] text-white font-extrabold">
                        ৩। {activePeriodLabels.allTitle}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="text-[13px] text-slate-800 font-sans">
                    <tr className="border border-slate-200 hover:bg-slate-50/50">
                      <td className="py-2.5 px-4 font-semibold border border-slate-200 font-mono text-slate-900">
                        ক) মোট আমানত আদায় (Deposits)
                      </td>
                      <td className="py-2.5 px-4 text-center border border-slate-200 font-medium font-sans">
                        {formatBengaliCurrency(summaryPrior.totalDeposits)}
                      </td>
                      <td className="py-2.5 px-4 text-center border border-slate-200 text-amber-900 font-bold">
                        {formatBengaliCurrency(summarySince.totalDeposits)}
                      </td>
                      <td className="py-2.5 px-4 text-center border border-slate-200 font-black text-gray-900 text-[13.5px]">
                        {formatBengaliCurrency(summaryAll.totalDeposits)}
                      </td>
                    </tr>
                    <tr className="border border-slate-200 hover:bg-slate-50/50">
                      <td className="py-2.5 px-4 font-semibold border border-slate-200 font-mono text-slate-900">
                        খ) মোট আমানত ফেরত (Savings Refunds)
                      </td>
                      <td className="py-2.5 px-4 text-center border border-slate-200 text-red-600 font-medium font-sans">
                        ({formatBengaliCurrency(summaryPrior.totalReturns)})
                      </td>
                      <td className="py-2.5 px-4 text-center border border-slate-200 text-red-600 font-medium font-sans">
                        ({formatBengaliCurrency(summarySince.totalReturns)})
                      </td>
                      <td className="py-2.5 px-4 text-center border border-slate-200 font-black text-red-600 text-[13.5px]">
                        ({formatBengaliCurrency(summaryAll.totalReturns)})
                      </td>
                    </tr>
                    <tr className="bg-slate-50/70 border border-slate-200">
                      <td className="py-2.5 px-4 font-bold border border-slate-200 font-mono text-slate-950 text-[13.5px]">
                        গ) সমিতি নিট আমানত সঞ্চয় স্থিতি
                      </td>
                      <td className="py-2.5 px-4 text-center border border-slate-200 font-bold text-slate-900 font-sans">
                        {formatBengaliCurrency(summaryPrior.netDeposits)}
                      </td>
                      <td className="py-2.5 px-4 text-center border border-slate-200 text-amber-950 font-bold">
                        {formatBengaliCurrency(summarySince.netDeposits)}
                      </td>
                      <td className="py-2.5 px-4 text-center border border-slate-200 font-black text-blue-900 text-[14px]">
                        {formatBengaliCurrency(summaryAll.netDeposits)}
                      </td>
                    </tr>
                    <tr className="border border-slate-200 hover:bg-slate-50/50">
                      <td className="py-2.5 px-4 font-semibold border border-slate-200 font-mono text-slate-900">
                        ঘ) প্রদানকৃত এককালীন ঋণ (Loans Given)
                      </td>
                      <td className="py-2.5 px-4 text-center border border-slate-200 font-medium font-sans">
                        ({formatBengaliCurrency(summaryPrior.totalLoansGiven)})
                      </td>
                      <td className="py-2.5 px-4 text-center border border-slate-200 font-medium font-sans">
                        ({formatBengaliCurrency(summarySince.totalLoansGiven)})
                      </td>
                      <td className="py-2.5 px-4 text-center border border-slate-200 font-extrabold text-slate-900 text-[13.5px]">
                        ({formatBengaliCurrency(summaryAll.totalLoansGiven)})
                      </td>
                    </tr>
                    <tr className="border border-slate-200 hover:bg-slate-50/50">
                      <td className="py-2.5 px-4 font-semibold border border-slate-200 font-mono text-slate-900">
                        ঙ) এককালীন ঋণ ফেরত (Loans Recovered)
                      </td>
                      <td className="py-2.5 px-4 text-center border border-slate-200 font-medium font-sans">
                        {formatBengaliCurrency(summaryPrior.totalLoansRecovered)}
                      </td>
                      <td className="py-2.5 px-4 text-center border border-slate-200 font-medium font-sans">
                        {formatBengaliCurrency(summarySince.totalLoansRecovered)}
                      </td>
                      <td className="py-2.5 px-4 text-center border border-slate-200 font-extrabold text-slate-900 text-[13.5px]">
                        {formatBengaliCurrency(summaryAll.totalLoansRecovered)}
                      </td>
                    </tr>
                    <tr className="border border-slate-200 hover:bg-slate-50/50">
                      <td className="py-2.5 px-4 font-semibold border border-slate-200 font-mono text-slate-900">
                        চ) মোট পরিচালন আয় (Incomes)
                      </td>
                      <td className="py-2.5 px-4 text-center border border-slate-200 text-emerald-800 font-medium font-sans">
                        {formatBengaliCurrency(summaryPrior.totalIncomes)}
                      </td>
                      <td className="py-2.5 px-4 text-center border border-slate-200 text-emerald-800 font-semibold">
                        {formatBengaliCurrency(summarySince.totalIncomes)}
                      </td>
                      <td className="py-2.5 px-4 text-center border border-slate-200 font-black text-emerald-800 text-[13.5px]">
                        {formatBengaliCurrency(summaryAll.totalIncomes)}
                      </td>
                    </tr>
                    <tr className="border border-slate-200 hover:bg-slate-50/50">
                      <td className="py-2.5 px-4 font-semibold border border-slate-200 font-mono text-slate-900">
                        ছ) মোট পরিচালন ব্যয় (Expenses)
                      </td>
                      <td className="py-2.5 px-4 text-center border border-slate-200 text-red-600 font-medium font-sans">
                        ({formatBengaliCurrency(summaryPrior.totalExpenses)})
                      </td>
                      <td className="py-2.5 px-4 text-center border border-slate-200 text-red-600 font-medium font-sans">
                        ({formatBengaliCurrency(summarySince.totalExpenses)})
                      </td>
                      <td className="py-2.5 px-4 text-center border border-slate-200 font-black text-red-600 text-[13.5px]">
                        ({formatBengaliCurrency(summaryAll.totalExpenses)})
                      </td>
                    </tr>
                    <tr className="bg-teal-50/30 border border-slate-200">
                      <td className="py-2.5 px-4 font-bold border border-slate-200 font-mono text-emerald-950 text-[13.5px]">
                        জ) নিট লাভ/ক্ষতি (Net Profit)
                      </td>
                      <td className="py-2.5 px-4 text-center border border-slate-200 font-semibold font-sans">
                        {formatBengaliCurrency(summaryPrior.netProfit)}
                      </td>
                      <td className="py-2.5 px-4 text-center border border-slate-200 font-semibold text-emerald-800">
                        {formatBengaliCurrency(summarySince.netProfit)}
                      </td>
                      <td className="py-2.5 px-4 text-center border border-slate-200 font-black text-emerald-950 text-[14px]">
                        {formatBengaliCurrency(summaryAll.netProfit)}
                      </td>
                    </tr>
                    <tr className="bg-amber-100/30 border border-slate-200">
                      <td className="py-2.5 px-4 font-extrabold border border-slate-200 font-mono text-amber-950 text-[13.5px]">
                        ঝ) প্রতিষ্ঠানের নীট মূলধন স্থিতি
                      </td>
                      <td className="py-2.5 px-4 text-center border border-slate-200 font-semibold text-amber-900 font-sans">
                        {formatBengaliCurrency(summaryPrior.netCapital)}
                      </td>
                      <td className="py-2.5 px-4 text-center border border-slate-200 font-bold text-amber-950">
                        {formatBengaliCurrency(
                          summarySince.netCapital - summaryPrior.netCapital,
                        )}
                        *
                      </td>
                      <td className="py-2.5 px-4 text-center border border-slate-200 font-black text-amber-950 text-[14.5px]">
                        {formatBengaliCurrency(summaryAll.netCapital)}
                      </td>
                    </tr>
                    <tr className="bg-slate-100 border-2 border-slate-300">
                      <td className="py-3 px-4 font-extrabold border border-slate-200 font-mono text-slate-900 text-[14px]">
                        ঞ) হাতে নগদ (ক্যাশ স্থিতি)
                      </td>
                      <td className="py-3 px-4 text-center border border-slate-200 font-black text-slate-800 font-sans">
                        {formatBengaliCurrency(summaryPrior.endingCash)}
                      </td>
                      <td className="py-3 px-4 text-center border border-slate-200 font-bold text-slate-800">
                        {formatBengaliCurrency(
                          summarySince.endingCash - summarySince.openingCash,
                        )}
                        *
                      </td>
                      <td className="py-3 px-4 text-center border border-slate-200 font-black text-[#0F213E] text-[14.5px]">
                        {formatBengaliCurrency(summaryAll.endingCash)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
          </div>
        </div>
      )}

      {reportTab === "members_summary" && (
        // Consolidated member accounts dashboard ledger - custom requested by client
        <div className="space-y-6">
          {/* Dashboard metric grids for member report tab */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 print-hide">
            <div className="bg-white p-4 rounded-xl shadow-xs border border-[#E2E7F0] flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold text-stone-500 block">
                  মোট নিবন্ধিত সদস্য
                </span>
                <span className="text-xl font-extrabold font-mono text-[#0F213E] mt-1 block">
                  {toBanglaNumber(members.length)} জন
                </span>
              </div>
              <div className="h-10 w-10 bg-[#F4F6FA] rounded-lg flex items-center justify-center text-[#0F213E] font-bold">
                <Users className="h-5 w-5" />
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl shadow-xs border border-[#E2E7F0] flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold text-stone-500 block">
                  সকলের আমানত নিট স্থিতি
                </span>
                <span className="text-xl font-extrabold font-mono text-emerald-900 mt-1 block">
                  {formatBengaliCurrency(grandTotalSavingsBalance)}
                </span>
              </div>
              <div className="h-10 w-10 bg-[#FDF8EC] rounded-lg flex items-center justify-center text-[#C6933A] font-bold">
                <Coins className="h-5 w-5" />
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl shadow-xs border border-[#E2E7F0] flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold text-stone-500 block">
                  এককালীন ঋণ বকেয়া স্থিতি
                </span>
                <span className="text-xl font-extrabold font-mono text-red-600 mt-1 block">
                  {formatBengaliCurrency(grandTotalLoanBalance)}
                </span>
              </div>
              <div className="h-10 w-10 bg-red-50 rounded-lg flex items-center justify-center text-red-600 font-bold">
                <TrendingUp className="h-5 w-5" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow p-5 border border-emerald-100" id="print-area-members-summary">
            {renderReportHeader(
              "সকল সদস্যের একত্রিত খতিয়ান ও সমন্বিত হিসাব বিবরণী",
              "সকল সদস্যের আমানত ও ঋণের খতিয়ান"
            )}

            {/* Header portion with Search & Actions */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 mb-4 border-b border-stone-100 print-hide">
              <div>
                <p className="text-xs text-stone-500 font-medium">
                  সদস্যদের ব্যক্তিগত সঞ্চয় হিসাব, ফেরত ও ঋণ স্থিতি তথ্য অনুসন্ধান:
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 print-hide">
                {/* Export excel option */}
                <button
                  type="button"
                  onClick={handleExportMembersReportToExcel}
                  className="py-2 px-3 border border-emerald-200 bg-white hover:bg-emerald-50 text-emerald-800 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <FileDown className="h-4 w-4 text-emerald-700" />
                  <span>এক্সেল ফাইলে এক্সপোর্ট</span>
                </button>
              </div>
            </div>

            {/* Live Client search inputs */}
            <div className="relative max-w-md print-hide mb-4">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                <Search className="h-4 w-4" />
              </span>
              <input
                type="text"
                placeholder="আইডি, নাম বা মোবাইল নাম্বার দিয়ে খতিয়ান ফিল্টার করুন..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full text-xs pl-9 pr-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white text-emerald-950 font-sans"
              />
            </div>

            {/* Grid list container */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse font-sans text-xs compact-member-table">
                <thead>
                  <tr className="bg-slate-50 text-slate-700 text-[10px] border-b border-slate-200 uppercase font-bold">
                    <th
                      onClick={() => handleSort("id")}
                      className="py-2.5 px-3 border-r border-slate-100 cursor-pointer select-none hover:bg-slate-100"
                    >
                      <div className="flex items-center gap-1">
                        <span>ডিজিটাল আইডি</span>
                        <ArrowUpDown className="h-3 w-3 text-slate-400 shrink-0" />
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort("name")}
                      className="py-2.5 px-3 border-r border-slate-100 cursor-pointer select-none hover:bg-slate-100"
                    >
                      <div className="flex items-center gap-1">
                        <span>সদস্যের নাম ও মোবাইল</span>
                        <ArrowUpDown className="h-3 w-3 text-slate-400 shrink-0" />
                      </div>
                    </th>
                    <th className="py-2.5 px-3 border-r border-slate-100 text-right">
                      মোট আমানত (+)
                    </th>
                    <th className="py-2.5 px-3 border-r border-slate-100 text-right text-red-600">
                      মোট ফেরত (-)
                    </th>
                    <th
                      onClick={() => handleSort("savingsBalance")}
                      className="py-2.5 px-3 border-r border-slate-100 text-right cursor-pointer select-none hover:bg-slate-100 text-emerald-800"
                    >
                      <div className="flex items-center justify-end gap-1 font-bold">
                        <span>আমানত স্থিতি</span>
                        <ArrowUpDown className="h-3 w-3 text-slate-400 shrink-0" />
                      </div>
                    </th>
                    <th className="py-2.5 px-3 border-r border-slate-100 text-right">
                      এককালীন ঋণ প্রদান
                    </th>
                    <th className="py-2.5 px-3 border-r border-slate-100 text-right">
                      মোট ঋণ ফেরত
                    </th>
                    <th
                      onClick={() => handleSort("loanBalance")}
                      className="py-2.5 px-3 text-right cursor-pointer select-none hover:bg-slate-100 text-red-600"
                    >
                      <div className="flex items-center justify-end gap-1 font-bold">
                        <span>ঋণের বকেয়া স্থিতি</span>
                        <ArrowUpDown className="h-3 w-3 text-slate-400 shrink-0" />
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[11.5px] text-slate-800">
                  {sortedMembersData.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="py-8 text-center text-stone-400"
                      >
                        কোন মিলকৃত সদস্য হিসাব পাওয়া যায়নি!
                      </td>
                    </tr>
                  ) : (
                    sortedMembersData.map((item) => (
                      <tr
                        key={item.member.id}
                        className={`hover:bg-slate-50/50 transition-colors ${
                          item.loanBalance > 0 ? "bg-red-50/10" : ""
                        }`}
                      >
                        <td className="py-2.5 px-3 border-r border-slate-100 font-bold text-center font-sans tracking-tight">
                          {getDigitalIdForMember(item.member)}
                        </td>
                        <td className="py-2.5 px-3 border-r border-slate-100 font-sans">
                          <p className="font-extrabold text-[#0F213E]">
                            {item.member.name}
                          </p>
                          <p className="text-[9.5px] text-gray-500">
                            {item.member.mobile}
                          </p>
                        </td>
                        <td className="py-2.5 px-3 border-r border-slate-100 text-right font-sans hover:bg-slate-50/30">
                          {formatBengaliCurrency(item.totalDeposit)}
                        </td>
                        <td className="py-2.5 px-3 border-r border-slate-100 text-right font-sans text-red-600 hover:bg-red-50/20">
                          {item.totalReturn > 0
                            ? `(${formatBengaliCurrency(item.totalReturn)})`
                            : formatBengaliCurrency(0)}
                        </td>
                        <td className="py-2.5 px-3 border-r border-slate-100 text-right font-extrabold font-sans text-emerald-800 hover:bg-emerald-50/20">
                          {formatBengaliCurrency(item.savingsBalance)}
                        </td>
                        <td className="py-2.5 px-3 border-r border-slate-100 text-right font-sans hover:bg-slate-50/30">
                          {item.totalLoanDisbursed > 0
                            ? formatBengaliCurrency(item.totalLoanDisbursed)
                            : formatBengaliCurrency(0)}
                        </td>
                        <td className="py-2.5 px-3 border-r border-slate-100 text-right font-sans hover:bg-slate-50/30">
                          {item.totalLoanRecovered > 0
                            ? formatBengaliCurrency(item.totalLoanRecovered)
                            : formatBengaliCurrency(0)}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-bold font-sans hover:bg-red-50/20 ${
                            item.loanBalance > 0
                              ? "text-red-600"
                              : "text-slate-600"
                          }`}
                        >
                          {item.loanBalance > 0
                            ? formatBengaliCurrency(item.loanBalance)
                            : formatBengaliCurrency(0)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {/* Summary footer for mathematical verification and checking */}
                {sortedMembersData.length > 0 && (
                  <tfoot className="bg-emerald-50/50 border-t-2 border-emerald-700 font-extrabold text-[12px] text-emerald-950">
                    <tr className="border-b border-emerald-100">
                      <td
                        colSpan={2}
                        className="py-3 px-3 text-center text-emerald-950 border-r border-slate-200"
                      >
                        সর্বমোট সংমিলন (GRAND TOTAL)
                      </td>
                      <td className="py-3 px-3 text-right border-r border-slate-200 text-emerald-800 font-sans">
                        {formatBengaliCurrency(grandTotalDeposit)}
                      </td>
                      <td className="py-3 px-3 text-right border-r border-slate-200 text-red-600 font-sans">
                        {grandTotalReturn > 0
                          ? `(${formatBengaliCurrency(grandTotalReturn)})`
                          : formatBengaliCurrency(0)}
                      </td>
                      <td className="py-3 px-3 text-right border-r border-slate-200 text-emerald-900 font-sans text-lg">
                        {formatBengaliCurrency(grandTotalSavingsBalance)}
                      </td>
                      <td className="py-3 px-3 text-right border-r border-slate-200 text-slate-900 font-sans">
                        {grandTotalLoanDisbursed > 0
                          ? formatBengaliCurrency(grandTotalLoanDisbursed)
                          : formatBengaliCurrency(0)}
                      </td>
                      <td className="py-3 px-3 text-right border-r border-slate-200 text-emerald-800 font-sans">
                        {grandTotalLoanRecovered > 0
                          ? formatBengaliCurrency(grandTotalLoanRecovered)
                          : formatBengaliCurrency(0)}
                      </td>
                      <td className="py-3 px-3 text-right text-red-600 font-sans text-lg">
                        {grandTotalLoanBalance > 0
                          ? formatBengaliCurrency(grandTotalLoanBalance)
                          : formatBengaliCurrency(0)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>

            {/* Reconciliation Proof of Combined Members Balances vs Financial Accounts */}
            <div className="mt-6 p-4 rounded-xl bg-amber-50/50 border border-amber-200 text-amber-950 text-[11px] leading-relaxed">
              <p className="font-bold mb-1">
                💡 খতিয়ান রিপোর্টের গাণিতিক শুদ্ধতা সূত্র:
              </p>
              <ul className="list-disc list-inside space-y-1 text-stone-800">
                <li>
                  সদস্যদের আমানত নিট স্থিতি (
                  <span className="font-bold text-emerald-800 font-sans">
                    {formatBengaliCurrency(grandTotalSavingsBalance)}
                  </span>
                  ) প্রতিষ্ঠান বিবরণীর ২.১ ও ২.২ ক্রমানুসার নিট আমানতের সমান।
                </li>
                <li>
                  নিট বকেয়া ঋণের পরিমাণ (
                  <span className="font-bold text-red-600 font-sans">
                    {formatBengaliCurrency(grandTotalLoanBalance)}
                  </span>
                  ) প্রতিষ্ঠানের মূল ব্যালেন্স শীট বকেয়া ঋণের (২.৩) সমান হতে
                  বাধ্য।
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {reportTab === "dual_period_savings" && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl shadow-sm p-4 sm:p-6 border border-[#E2E7F0]" id="print-area-dual-period-savings">
            {renderReportHeader(
              "সদস্য দ্বিকালীন আমানত (সঞ্চয়) খতিয়ান সংক্ষেপ বিবরণী",
              `সদস্যদের ১ম সময়কাল (${activePeriodLabels.priorTitle}) এবং ২য় সময়কাল (${activePeriodLabels.sinceTitle}) এর সঞ্চয় এবং স্থিতি`
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 mb-6 print-hide">
              <button
                type="button"
                onClick={handleExportDualPeriodSavingsReportToExcel}
                className="flex items-center gap-1 py-2 px-3 bg-blue-700 hover:bg-blue-800 text-white rounded-lg text-xs font-bold transition shadow-sm cursor-pointer"
              >
                <FileDown className="h-4 w-4" /> Excel ডাউনলোড
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center gap-1 py-1.5 px-3.5 bg-[#0F213E] hover:bg-[#162C4E] text-white rounded-lg text-xs font-extrabold transition shadow-sm cursor-pointer"
              >
                <Printer className="h-4 w-4 text-[#D8A24A]" /> প্রিন্ট ও পিডিএফ (PDF)
              </button>
              <button
                type="button"
                onClick={() => downloadElementAsImage("print-area-dual-period-savings", "সদস্য_দ্বিকালীন_সঞ্চয়_রিপোর্ট")}
                className="flex items-center gap-1 py-1.5 px-3.5 bg-[#C6933A] hover:bg-[#B3812D] text-[#0F213E] rounded-lg text-xs font-extrabold transition shadow-sm cursor-pointer"
              >
                <Image className="h-4 w-4" /> ছবি ডাউনলোড (PNG)
              </button>
            </div>

            {/* Live Client search inputs */}
            <div className="relative max-w-md print:hidden mb-4">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                <Search className="h-4 w-4" />
              </span>
              <input
                type="text"
                placeholder="আইডি, নাম বা মোবাইল নাম্বার দিয়ে খতিয়ান ফিল্টার করুন..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full text-xs pl-9 pr-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white text-emerald-950 font-sans"
              />
            </div>

            {/* Grid list container */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse font-sans text-xs compact-member-table">
                <thead>
                  <tr className="bg-slate-50 text-slate-700 text-[10px] border-b border-slate-200 uppercase font-bold">
                    <th className="py-2.5 px-3 border-r border-slate-100 text-center w-16">
                      ডিজিটাল আইডি
                    </th>
                    <th className="py-2.5 px-3 border-r border-slate-100 text-left">
                      সদস্যের নাম ও মোবাইল
                    </th>
                    <th className="py-2.5 px-3 border-r border-slate-100 text-right bg-emerald-50/10">
                      ১ম ({activePeriodLabels.priorShort}) জমা (+)
                    </th>
                    <th className="py-2.5 px-3 border-r border-slate-100 text-right bg-rose-50/10 text-red-700">
                      ১ম ({activePeriodLabels.priorShort}) ফেরত (-)
                    </th>
                    <th className="py-2.5 px-3 border-r border-slate-100 text-right bg-emerald-100/20 text-emerald-900 font-extrabold">
                      ১ম নিট সঞ্চয়
                    </th>
                    <th className="py-2.5 px-3 border-r border-slate-100 text-right bg-emerald-50/10">
                      ২য় ({activePeriodLabels.sinceShort}) জমা (+)
                    </th>
                    <th className="py-2.5 px-3 border-r border-slate-100 text-right bg-rose-50/10 text-red-700">
                      ২য় ({activePeriodLabels.sinceShort}) ফেরত (-)
                    </th>
                    <th className="py-2.5 px-3 border-r border-slate-100 text-right bg-emerald-100/20 text-emerald-900 font-extrabold">
                      ২য় নিট সঞ্চয়
                    </th>
                    <th className="py-2.5 px-3 text-right bg-amber-500/10 text-amber-950 font-black">
                      সর্বমোট সঞ্চয় স্থিতি
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[11px] text-slate-800">
                  {sortedMembersData.length === 0 ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="py-8 text-center text-stone-400"
                      >
                        কোন মিলকৃত সদস্য হিসাব পাওয়া যায়নি!
                      </td>
                    </tr>
                  ) : (
                    sortedMembersData.map((item) => (
                      <tr
                        key={item.member.id}
                        className="hover:bg-slate-50/50 transition-colors"
                      >
                        <td className="py-2.5 px-3 border-r border-slate-100 font-bold text-center font-sans tracking-tight">
                          {getDigitalIdForMember(item.member)}
                        </td>
                        <td className="py-2.5 px-3 border-r border-slate-100 font-sans">
                          <p className="font-extrabold text-[#0F213E]">
                            {item.member.name}
                          </p>
                          <p className="text-[9.5px] text-gray-500">
                            {item.member.mobile}
                          </p>
                        </td>
                        <td className="py-2.5 px-3 border-r border-slate-100 text-right font-sans">
                          {formatBengaliCurrency(item.p1Deposit)}
                        </td>
                        <td className="py-2.5 px-3 border-r border-slate-100 text-right font-sans text-red-600">
                          {item.p1Return > 0
                            ? `(${formatBengaliCurrency(item.p1Return)})`
                            : formatBengaliCurrency(0)}
                        </td>
                        <td className="py-2.5 px-3 border-r border-slate-100 text-right font-bold font-sans text-emerald-800 bg-emerald-50/15">
                          {formatBengaliCurrency(item.p1Balance)}
                        </td>
                        <td className="py-2.5 px-3 border-r border-slate-100 text-right font-sans">
                          {formatBengaliCurrency(item.p2Deposit)}
                        </td>
                        <td className="py-2.5 px-3 border-r border-slate-100 text-right font-sans text-red-600">
                          {item.p2Return > 0
                            ? `(${formatBengaliCurrency(item.p2Return)})`
                            : formatBengaliCurrency(0)}
                        </td>
                        <td className="py-2.5 px-3 border-r border-slate-100 text-right font-bold font-sans text-emerald-800 bg-emerald-50/15">
                          {formatBengaliCurrency(item.p2Balance)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-black font-sans text-emerald-900 bg-amber-500/5 text-[11.5px]">
                          {formatBengaliCurrency(item.savingsBalance)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {sortedMembersData.length > 0 && (
                  <tfoot className="bg-emerald-50/50 border-t-2 border-emerald-700 font-extrabold text-[12px] text-emerald-950">
                    <tr className="border-b border-emerald-100">
                      <td
                        colSpan={2}
                        className="py-3 px-3 text-center text-emerald-950 border-r border-slate-100"
                      >
                        সর্বমোট সংমিলন (GRAND TOTAL)
                      </td>
                      <td className="py-3 px-3 text-right border-r border-slate-100 text-emerald-800 font-sans">
                        {formatBengaliCurrency(grandP1Deposit)}
                      </td>
                      <td className="py-3 px-3 text-right border-r border-slate-100 text-red-600 font-sans">
                        {grandP1Return > 0
                          ? `(${formatBengaliCurrency(grandP1Return)})`
                          : formatBengaliCurrency(0)}
                      </td>
                      <td className="py-3 px-3 text-right border-r border-slate-100 text-emerald-900 font-sans text-xs bg-emerald-100/30">
                        {formatBengaliCurrency(grandP1Balance)}
                      </td>
                      <td className="py-3 px-3 text-right border-r border-slate-100 text-emerald-800 font-sans">
                        {formatBengaliCurrency(grandP2Deposit)}
                      </td>
                      <td className="py-3 px-3 text-right border-r border-slate-100 text-red-600 font-sans">
                        {grandP2Return > 0
                          ? `(${formatBengaliCurrency(grandP2Return)})`
                          : formatBengaliCurrency(0)}
                      </td>
                      <td className="py-3 px-3 text-right border-r border-slate-100 text-emerald-900 font-sans text-xs bg-emerald-100/30">
                        {formatBengaliCurrency(grandP2Balance)}
                      </td>
                      <td className="py-3 px-3 text-right text-emerald-950 font-sans text-sm bg-amber-500/10">
                        {formatBengaliCurrency(grandTotalSavingsBalance)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>

            <div className="mt-6 p-4 rounded-xl bg-amber-50/50 border border-amber-200 text-amber-950 text-[11px] leading-relaxed">
              <p className="font-bold mb-1">
                💡 দ্বিকালীন সঞ্চয় রিপোর্টের গাণিতিক শুদ্ধতা সূত্র:
              </p>
              <p className="text-stone-800 font-sans">
                ১ম সময়কালের নিট সঞ্চয় স্থিতি (
                <span className="font-bold text-emerald-800">
                  {formatBengaliCurrency(grandP1Balance)}
                </span>
                ) এবং ২য় সময়কালের নিট সঞ্চয় স্থিতি (
                <span className="font-bold text-emerald-800">
                  {formatBengaliCurrency(grandP2Balance)}
                </span>
                ) যোগ করলে মোট স্থায়ী সঞ্চয় নিট স্থিতি বা ব্যালেন্স (
                <span className="font-bold text-amber-950">
                  {formatBengaliCurrency(grandTotalSavingsBalance)}
                </span>
                ) এর সমান হবে।
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
