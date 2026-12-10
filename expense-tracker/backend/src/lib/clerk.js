const { clerkClient } = require('@clerk/express');

// Extracts the verified primary email from a Clerk user object; returns null unless verified.
function verifiedPrimaryEmail(clerkUser) {
  if (!clerkUser) return null;
  const emails = Array.isArray(clerkUser.emailAddresses) ? clerkUser.emailAddresses : [];
  const primary =
    emails.find((e) => e.id === clerkUser.primaryEmailAddressId) ||
    (emails.length === 1 ? emails[0] : null);
  if (!primary || primary.verification?.status !== 'verified' || !primary.emailAddress) {
    return null;
  }
  return String(primary.emailAddress).trim().toLowerCase();
}

function clerkDisplayName(clerkUser) {
  if (!clerkUser) return undefined;
  const full =
    clerkUser.fullName ||
    [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ').trim();
  return full ? full.slice(0, 80) : undefined;
}

module.exports = { clerkClient, verifiedPrimaryEmail, clerkDisplayName };
