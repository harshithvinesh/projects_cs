// Created for every new user. Names are unique per user.
const DEFAULT_CATEGORIES = [
  { name: 'Consulting', kind: 'INCOME', icon: 'briefcase', business: true },
  { name: 'Other income', kind: 'INCOME', icon: 'plus-circle', business: true },
  { name: 'Food', kind: 'EXPENSE', icon: 'utensils', rules: ['SWIGGY', 'ZOMATO'] },
  { name: 'Rent', kind: 'EXPENSE', icon: 'home' },
  { name: 'Travel', kind: 'EXPENSE', icon: 'car', rules: ['UBER', 'OLA', 'RAPIDO', 'IRCTC'] },
  { name: 'Bills', kind: 'EXPENSE', icon: 'receipt' },
  { name: 'Shopping', kind: 'EXPENSE', icon: 'shopping-bag', rules: ['AMAZON', 'FLIPKART'] },
  { name: 'Health', kind: 'EXPENSE', icon: 'heart-pulse' },
  { name: 'Investment', kind: 'EXPENSE', icon: 'trending-up' },
  { name: 'Other', kind: 'EXPENSE', icon: 'circle' },
];

// Added when a role is picked (F31). Consulting is already there for everyone.
const ROLE_CATEGORIES = {
  STUDENT: { name: 'Pocket money', kind: 'INCOME', icon: 'wallet' },
  SALARIED: { name: 'Salary', kind: 'INCOME', icon: 'banknote' },
};

// What work costs (F16), for accounts that see the freelancer features.
const WORK_CATEGORIES = [
  { name: 'Software & hosting', kind: 'EXPENSE', icon: 'server', business: true },
  { name: 'Equipment', kind: 'EXPENSE', icon: 'laptop', business: true },
  { name: 'Client travel', kind: 'EXPENSE', icon: 'map', business: true },
];

module.exports = { DEFAULT_CATEGORIES, ROLE_CATEGORIES, WORK_CATEGORIES };
