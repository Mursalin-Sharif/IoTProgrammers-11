const fetch = global.fetch;
const jar = {};
function save(res){ const cookie = res.headers.get('set-cookie'); if(cookie) jar.cookie = cookie; }
function headers(){ return {'Content-Type':'application/json', Cookie: jar.cookie||''}; }
(async()=>{
  try{
    let res = await fetch('http://localhost:3000/api/login',{method:'POST',headers:headers(),body:JSON.stringify({identifier:'admin',password:'admin123'})}); save(res);
    console.log('LOGIN',res.status, await res.json());
    res = await fetch('http://localhost:3000/api/cart',{method:'POST',headers:headers(),body:JSON.stringify({courseId:'c1'})}); console.log('ADD CART',res.status, await res.json());
    res = await fetch('http://localhost:3000/api/payment/surjopay/initiate',{method:'POST',headers:headers(),body:JSON.stringify({})}); console.log('INITIATE',res.status, await res.text());
  } catch(e) { console.error(e); }
})();