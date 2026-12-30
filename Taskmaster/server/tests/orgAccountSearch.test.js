const { listOrgAccounts } = require('../controllers/orgAccountController');
const OrgAccount = require('../models/OrgAccount');
require('../models/Project');
require('../models/User');

it('finds accounts when the search contains special characters', async () => {
  await OrgAccount.collection.insertOne({ label: 'C++ (team)', platform: 'Other', category: 'other', status: 'active' });
  const res = { json: jest.fn(), status: jest.fn().mockReturnThis() };
  await listOrgAccounts({ query: { search: 'C++ (' } }, res);
  expect(res.status).not.toHaveBeenCalled();
  expect(JSON.stringify(res.json.mock.calls[0][0])).toContain('C++ (team)');
});
