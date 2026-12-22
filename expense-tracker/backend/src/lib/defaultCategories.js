// Created for every new user. Names are unique per user.
const DEFAULT_CATEGORIES = [
  { name: 'Consulting', kind: 'INCOME', icon: 'briefcase' },
  { name: 'Other income', kind: 'INCOME', icon: 'plus-circle' },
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

module.exports = { DEFAULT_CATEGORIES, ROLE_CATEGORIES };
