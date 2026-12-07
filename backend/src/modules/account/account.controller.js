const service = require('./account.service');
const { clearAuthCookie } = require('../../middleware/auth');

module.exports = {
  async exportCsv(req, res) {
    const { filename, csv } = await service.exportCsv(req.user.id, req.valid.params.dataset);
    res.set({
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store', // personal data: never kept by browsers or proxies
    });
    res.send(csv);
  },
  async remove(req, res) {
    await service.deleteAccount(req.user.id, req.valid.body, { clerkUsers: req.app.locals.clerkUsers });
    clearAuthCookie(res);
    res.status(204).end();
  },
};
