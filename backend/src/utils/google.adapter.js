function adaptGoogleProfile(payload, appUser) {
  return {
    googleId: payload.sub,
    email: String(payload.email || "").toLowerCase(),
    name: payload.name || payload.email,
    avatarUrl: payload.picture || null,
    internalUserId: appUser.user_id,
    customerId: appUser.customer_id,
    role: appUser.role
  };
}

module.exports = { adaptGoogleProfile };
