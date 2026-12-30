const { withFirefox, sleep } = require('./lib/mdriver');
const citi = require('./citi');
const fs = require('fs');
const path = require('path');

// ../secs/testcc.txt lines: 0 firefox exe, 1 profile dir, 2 url, 3 userid, 4 password
function getParams() {
  const a = fs.readFileSync('../secs/testcc.txt', 'utf8').split(/\r?\n/).map(s => s.trim());
  return { firefoxLocation: a[0], profileLocation: a[1], url: a[2], userId: a[3], password: a[4] };
}

const csvq = v => v == null ? '' : /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v);
const cols = ['date', 'description', 'amount', 'status', 'balance'];
const toCsv = rows => [cols.join(','), ...rows.map(t => cols.map(c => csvq(t[c])).join(','))].join('\n') + '\n';

const { firefoxLocation, profileLocation, url, userId, password } = getParams();
if (!userId || !password) throw new Error('add userid (line 4) and password (line 5) to ../secs/testcc.txt');

withFirefox(2828, profileLocation, async m => {
  await m.go(url);
  await citi.login(m, userId, password);
  await sleep(3000);
  await citi.dismissPopups(m);
  const accounts = await citi.listAccounts(m);
  console.log('accounts:', accounts.map(a => `${a.type}_${a.number}`).join(', ') || '(none)');
  fs.mkdirSync('temp', { recursive: true });

  for (const account of accounts) {
    const file = path.join('temp', `${account.type}_${account.number}.txt`);
    try {
      const tx = await citi.getAccountTransactions(m, account);
      const csv = toCsv(tx);
      fs.writeFileSync(file, csv);
      console.log(file, tx.length, 'transactions');
      console.log(csv);
    } catch (e) {
      console.error(file, e.message);
      fs.writeFileSync(file, cols.join(',') + '\n');
    }
  }
  await sleep(3000);
}, { firefox: firefoxLocation });
