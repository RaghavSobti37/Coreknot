const { resolveRequestUser } = require('../middleware/authMiddleware');

/**
 * UploadThing route middleware — verifies session (Clerk or legacy JWT), not token presence alone.
 */
async function requireAuthenticatedUpload(req) {
  // Route middleware only runs for client upload requests (UploadThing callbacks go to onUploadComplete
  // and are signature-verified by the library), so a client-supplied uploadthing-hook header must not
  // skip the session check.
  const { user, suspended } = await resolveRequestUser(req);
  if (suspended || !user) {
    throw new Error('Unauthorized — sign in again and retry the upload');
  }

  req.user = user;
  return { userId: user._id.toString() };
}

module.exports = { requireAuthenticatedUpload };
