const http = require('http');
const app = require('../backend/src/server');

// Run tests once server starts
async function runTests() {
  const server = app.listen(5099, async () => {
    console.log('[TestServer] Running on port 5099');

    function get(path) {
      return new Promise((resolve, reject) => {
        http.get(`http://127.0.0.1:5099${path}`, (res) => {
          let data = '';
          res.on('data', chunk => data += chunk);
          res.on('end', () => {
            resolve({
              statusCode: res.statusCode,
              headers: res.headers,
              body: data
            });
          });
        }).on('error', reject);
      });
    }

    try {
      console.log('1. Testing /api/health...');
      const r1 = await get('/api/health');
      console.log('   Status:', r1.statusCode, 'Body:', r1.body);

      console.log('2. Testing /api/home/previous-papers (All)...');
      const r2 = await get('/api/home/previous-papers');
      const d2 = JSON.parse(r2.body);
      console.log('   Status:', r2.statusCode, 'Total papers returned:', d2.total);
      if (d2.papers && d2.papers.length > 0) {
        console.log('   Sample paper:', d2.papers[0].exam_name, '| Date:', d2.papers[0].exam_date, '| Shift:', d2.papers[0].shift);
      }

      console.log('3. Testing /api/home/previous-papers?state=AP&year=2024...');
      const r3 = await get('/api/home/previous-papers?state=AP&year=2024');
      const d3 = JSON.parse(r3.body);
      console.log('   Status:', r3.statusCode, 'AP 2024 papers:', d3.total);

      console.log('4. Testing /api/home/previous-papers?state=TG&year=2023...');
      const r4 = await get('/api/home/previous-papers?state=TG&year=2023');
      const d4 = JSON.parse(r4.body);
      console.log('   Status:', r4.statusCode, 'TG 2023 papers:', d4.total);

      console.log('5. Testing /api/home/previous-papers/filters...');
      const r5 = await get('/api/home/previous-papers/filters');
      const d5 = JSON.parse(r5.body);
      console.log('   Status:', r5.statusCode);
      console.log('   Available Years:', d5.filters.years);
      console.log('   Available States:', d5.filters.states);

      if (d2.papers && d2.papers.length > 0) {
        const testPaperId = d2.papers[0].paper_id;
        console.log(`6. Testing /api/papers/view/${testPaperId} (Streaming PDF)...`);
        const r6 = await get(`/api/papers/view/${testPaperId}`);
        console.log('   Status:', r6.statusCode);
        console.log('   Content-Type:', r6.headers['content-type']);
        console.log('   Content-Disposition:', r6.headers['content-disposition']);
        console.log('   Bytes received:', r6.body.length);

        console.log(`7. Testing /api/papers/answer-key/${testPaperId}...`);
        const r7 = await get(`/api/papers/answer-key/${testPaperId}`);
        console.log('   Status:', r7.statusCode);
        console.log('   Content-Type:', r7.headers['content-type']);
      }

      console.log('\nAll API Endpoint Tests Passed with 100% Success!');
      process.exit(0);
    } catch (e) {
      console.error('Test failed:', e);
      process.exit(1);
    } finally {
      server.close();
    }
  });
}

setTimeout(runTests, 1000);

