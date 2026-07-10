const fetch = globalThis.fetch;
const jar = {};
function save(res){ const cookie = res.headers.get('set-cookie'); if(cookie) jar.cookie = cookie; }
function headers(){ return {'Content-Type':'application/json', Cookie: jar.cookie||''}; }
(async()=>{
  try{
    const login = await fetch('http://localhost:3000/api/login',{method:'POST',headers:headers(),body:JSON.stringify({identifier:'admin',password:'admin123'})});
    save(login);
    const loginBody = await login.json();
    console.log('LOGIN',login.status, JSON.stringify(loginBody));
    const methods = await fetch('http://localhost:3000/api/payment/methods',{headers:headers()});
    console.log('METHODS', methods.status, await methods.text());
    const test = await fetch('http://localhost:3000/api/payment/surjopay/test-token',{method:'POST',headers:headers(),body:JSON.stringify({username:'sp_sandbox',password:'pyyk97hu&6u6',endpoint:'https://sandbox.shurjopayment.com',sandboxMode:true})});
    console.log('TEST-TOKEN',test.status, await test.text());
    const init = await fetch('http://localhost:3000/api/payment/surjopay/initiate',{method:'POST',headers:headers(),body:JSON.stringify({})});
    console.log('INITIATE', init.status, await init.text());
  } catch(e){ console.error(e); }
})();
