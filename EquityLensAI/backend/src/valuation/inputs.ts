import type { ValuationFinancialInputs } from '@equitylensai/shared';
import { financialService } from '../financial/financialService.js';
import { marketService } from '../market/marketService.js';

function netDebt(
  shortTermDebt: number | null,
  longTermDebt: number | null,
  cash: number | null,
): number | null {
  if (shortTermDebt === null && longTermDebt === null) return null;
  if (cash === null) return null;
  return (shortTermDebt ?? 0) + (longTermDebt ?? 0) - cash;
}

export async function loadValuationInputs(
  symbol: string,
  exchange = 'NSE',
): Promise<ValuationFinancialInputs> {
  const cleanSymbol = symbol.trim().toUpperCase();
  const cleanExchange = exchange.trim().toUpperCase();
  const analysis = await financialService.getFinancialAnalysis({
    symbol: cleanSymbol,
    exchange: cleanExchange,
    period: 'annual',
  });
  const latest = analysis.latestAnnual;
  let listingCurrency: string | null = null;
  let shares: number | null =
    latest.income.dilutedSharesOutstanding ?? latest.income.basicSharesOutstanding;
  try {
    const quote = await marketService.getQuote({ symbol: cleanSymbol, exchange: cleanExchange });
    listingCurrency = quote.currency;
  } catch {
    listingCurrency = null;
  }
  try {
    const profile = await marketService.getCompanyProfile({
      symbol: cleanSymbol,
      exchange: cleanExchange,
    });
    shares = shares ?? profile.sharesOutstanding ?? null;
  } catch {
    // keep statement shares
  }

  const cash = latest.balanceSheet.cash;
  const shortTermDebt = latest.balanceSheet.shortTermDebt;
  const longTermDebt = latest.balanceSheet.longTermDebt;
  const debtNet = netDebt(shortTermDebt, longTermDebt, cash);
  const bookValue = latest.balanceSheet.totalStockholderEquity;
  const bookValuePerShare =
    bookValue !== null && shares !== null && shares > 0 ? bookValue / shares : null;
  const mixedCurrency = Boolean(
    listingCurrency && analysis.currency && listingCurrency.toUpperCase() !== analysis.currency.toUpperCase(),
  );
  const limitations = [
    'Statement scope is unverified.',
    'Forward consensus EPS is unavailable.',
  ];
  if (latest.cashFlow.deprecationAndAmortization === null) {
    limitations.push('Depreciation and amortisation are unavailable.');
  }
  if (latest.cashFlow.capitalExpenditures === null) {
    limitations.push('Capital expenditure is unavailable.');
  }
  if (latest.income.incomeTaxExpense === null) limitations.push('Tax expense is unavailable.');
  if (latest.cashFlow.changesInWorkingCapital === null) {
    limitations.push('Working capital change is unavailable.');
  }
  if (shares === null) limitations.push('Shares outstanding are unavailable.');
  if (debtNet === null) limitations.push('Net debt cannot be computed from available debt and cash.');
  if (mixedCurrency) {
    limitations.push(
      `Statements are reported in ${analysis.currency} while the listing trades in ${listingCurrency}. Price-based studio outputs are not computed.`,
    );
  }

  return {
    symbol: cleanSymbol,
    exchange: cleanExchange,
    statementCurrency: analysis.currency,
    listingCurrency,
    mixedCurrency,
    periodEndDate: latest.periodEndDate,
    source: analysis.source,
    revenue: latest.income.totalRevenue,
    ebit: latest.income.operatingIncome,
    ebitda: latest.income.ebitda,
    taxExpense: latest.income.incomeTaxExpense,
    incomeBeforeTax: latest.income.incomeBeforeTax,
    depreciationAmortization: latest.cashFlow.deprecationAndAmortization,
    capex: latest.cashFlow.capitalExpenditures,
    workingCapitalChange: latest.cashFlow.changesInWorkingCapital,
    cash,
    shortTermDebt,
    longTermDebt,
    netDebt: debtNet,
    sharesOutstanding: shares,
    eps: latest.income.dilutedEPS ?? latest.income.basicEPS,
    bookValue,
    bookValuePerShare,
    freeCashFlow: latest.cashFlow.freeCashFlow,
    trailingPe: mixedCurrency ? null : analysis.valuation.peRatio.value,
    trailingPb: mixedCurrency ? null : analysis.valuation.priceToBook.value,
    trailingEvEbitda: analysis.valuation.evToEbitda.value,
    limitations,
  };
}
