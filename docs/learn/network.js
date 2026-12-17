(() => {
  // Construct a teaching transcript. No access to the browser's network, credentials or cookie jar.
  const node = typeof module !== "undefined" && module.exports;
  const inspect = node ? require("./identity-flow.js").inspectCookie : window.inspectLessonCookie;
  const pair = node ? require("./pkce.js") : window.pkceExample;
  const form = entries => new URLSearchParams(entries).toString();
  const cookie = c => c.name + "=" + c.value;
  const writeCookie = c => `Set-Cookie: ${cookie(c)}; Path=/; Max-Age=${c.maxAge}; Secure; HttpOnly; SameSite=Lax`;
  const redirect = (target,session) => [
    "HTTP/1.1 302 Found","Location: " + target,...(session ? [writeCookie(session)] : [])
  ].join("\r\n");
  const unavailable = "HTTP/1.1 503 Service Unavailable\r\nRetry-After: 60";
  const json = data => [
    "HTTP/1.1 200 OK","Content-Type: application/json","Cache-Control: no-store",
    "Pragma: no-cache","",JSON.stringify(data,null,2)
  ].join("\r\n");
  function traceFor(mode) {
    const outage=mode==="outage", active=mode==="active";
    const idp=inspect(2,mode,"idp"), afterLogin=inspect(3,mode,"idp");
    const app=inspect(6,mode,"app");
    const callback="https://"+app.host+"/callback";
    const state="st_U7mE2pXi", code="ac_Z3pQ9s7V";
    // The inspector uses these same objects as the simulated wire messages.
    const authParams={
      client_id:"demo-app",response_type:"code",redirect_uri:callback,
      scope:"openid data.read",state,nonce:"n_H7q1P8Km",
      code_challenge:pair.challenge,code_challenge_method:"S256"
    };
    const authURL="/authorize?"+form(authParams);
    const loginRedirect=redirect("https://"+idp.host+authURL);
    const returnParams={code,state};
    const returnQuery=form(returnParams);
    const callbackRedirect=redirect(callback+"?"+returnQuery,afterLogin.written ? afterLogin : null);
    const get=(path,host,header)=>`GET ${path} HTTP/1.1\r\nHost: ${host}`+(header ? "\r\n"+header : "");
    const tokenPost=params=>[
      "POST /token HTTP/1.1","Host: "+idp.host,"Authorization: Basic <redacted>",
      "Content-Type: application/x-www-form-urlencoded","",form(params)
    ].join("\r\n");
    const authorize=get(authURL,idp.host,idp.sent ? "Cookie: "+cookie(idp) : "");
    const call=get("/callback?"+returnQuery,app.host);
    const access=outage ? "demo.previous.access" : "demo.access.v1";
    const refresh=outage ? "demo_previous_refresh" : "demo_refresh_01";
    const data={items:[]};
    const steps=[];
    function add(side,from,to,method,path,status,request,response,more={}) {
      const step=steps.length+1;
      steps.push({step,side,from,to,method,path,status,request,response,...more});
    }
    add("browser","Browser","App Backend","GET","/login",302,
      get("/login",app.host),loginRedirect,{params:authParams});
    add("browser","Browser","IdP","GET","/authorize",outage ? 503 : active ? 302 : 200,
      authorize,outage ? unavailable : active ? callbackRedirect :
        "HTTP/1.1 200 OK\r\nContent-Type: text/html\r\n\r\n<title>Sign in</title>…",
      {params:authParams,issued:active ? returnParams : null});
    // The login form interaction is omitted. The /callback request finishes at step 5.
    if (!outage) {
      const exchange={grant_type:"authorization_code",code,redirect_uri:callback,code_verifier:pair.original};
      const tokens={token_type:"Bearer",expires_in:900,id_token:"demo.identity.signature",access_token:access,refresh_token:refresh};
      add("browser","Browser","App Backend","GET","/callback",null,call,"",
        {redirect:callbackRedirect,completesAt:5,params:returnParams});
      add("server","App Backend","IdP","POST","/token",200,
        tokenPost(exchange),json(tokens),{form:exchange,json:tokens});
      add("browser","App Backend","Browser","↳","/callback",302,call,redirect("/",app),{replyTo:3});
    } else {
      // A single outage starting at /authorize cannot produce a code, exchange or new app session.
      add("blocked","Browser","App Backend","GET","/callback",null,"","");
      add("blocked","App Backend","IdP","POST","/token",null,"","");
      add("blocked","App Backend","Browser","↳","/callback",null,"","");
    }
    // In an outage these are independent requests from a previously signed-in session.
    add("browser","Browser","App Backend","GET","/data",null,
      get("/data",app.host,"Cookie: "+cookie(app)),"",{completesAt:7});
    add("server","App Backend","Resource API","GET","/data",200,
      get("/data","api.example.test","Authorization: Bearer "+access),json(data),
      {browserResponse:json(data),bearer:access,json:data});
    const renewal={grant_type:"refresh_token",refresh_token:refresh};
    const renewed=outage ? null : {token_type:"Bearer",expires_in:900,access_token:"demo.access.v2"};
    add("server","App Backend","IdP","POST","/token",outage ? 503 : 200,
      tokenPost(renewal),outage ? unavailable : json(renewed),{form:renewal,json:renewed});
    return steps;
  }
  if (node) module.exports={traceFor};
  else window.lessonNetworkTrace=traceFor;
})();
