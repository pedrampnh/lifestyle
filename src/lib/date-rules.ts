/** قواعد مشترک برای تاریخ‌ها و اسناد؛ بدون وابستگی به state یا UI. */
export const isLicenseTitle = (title: string) => /گواهی.*نامه/.test(title);

/** گواهینامه‌های جدید ۵ ساله و موارد قدیمی ۱۰ ساله. */
export const NEW_LICENSE_VALIDITY_YEARS = 5;
export const LEGACY_LICENSE_VALIDITY_YEARS = 10;

export const licenseValidityYears = (value?: number, fallback: number = NEW_LICENSE_VALIDITY_YEARS) =>
  value === LEGACY_LICENSE_VALIDITY_YEARS ? LEGACY_LICENSE_VALIDITY_YEARS : value === NEW_LICENSE_VALIDITY_YEARS ? NEW_LICENSE_VALIDITY_YEARS : fallback;
