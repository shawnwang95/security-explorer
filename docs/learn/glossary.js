(() => {
  const names = {
    IAM: "Identity and Access Management",
    AuthN: "Authentication", AuthZ: "Authorization",
    MFA: "Multi-Factor Authentication", SSO: "Single Sign-On",
    IdP: "Identity Provider", SCIM: "System for Cross-domain Identity Management",
    RBAC: "Role-Based Access Control", ABAC: "Attribute-Based Access Control",
    OIDC: "OpenID Connect", OAuth: "Open Authorization", SAML: "Security Assertion Markup Language",
    JWT: "JSON Web Token", API: "Application Programming Interface",
    HTTP: "Hypertext Transfer Protocol", AI: "Artificial Intelligence", XHR: "XMLHttpRequest",
    CA: "Certificate Authority", DNS: "Domain Name System", IP: "Internet Protocol",
    NIST: "National Institute of Standards and Technology", SP: "Special Publication",
    OWASP: "Open Worldwide Application Security Project", CONNECT: "HTTP method to open a tunnel",
    PKCE: "Proof Key for Code Exchange", JWKS: "JSON Web Key Set", DPoP: "Demonstrating Proof of Possession",
    URL: "Uniform Resource Locator", URI: "Uniform Resource Identifier", BFF: "Backend for Frontend",
    MDN: "Mozilla Developer Network", TCP: "Transmission Control Protocol",
    ES256: "Elliptic Curve Digital Signature Algorithm with P-256 and SHA-256", UTC: "Coordinated Universal Time",
    ASCII: "American Standard Code for Information Interchange", SHA256: "Secure Hash Algorithm, 256-bit digest",
    BASE64URL: "URL-safe Base64 encoding", Base64url: "URL-safe Base64 encoding",
    "SHA-256": "Secure Hash Algorithm, 256-bit digest", S256: "PKCE challenge method using SHA-256",
    MCP: "Model Context Protocol", KMS: "Key Management Service",
    SQL: "Structured Query Language", TLS: "Transport Layer Security",
    mTLS: "Mutual Transport Layer Security", WebAuthn: "Web Authentication",
    "ID Token": "OpenID Connect ID Token", ID: "Identifier", DLP: "Data Loss Prevention", HR: "Human Resources",
    DEK: "Data Encryption Key", KEK: "Key Encryption Key", PII: "Personally Identifiable Information",
    RSS: "Restricted Session Scopes", JSON: "JavaScript Object Notation", APIs: "Application Programming Interfaces",
    AWS: "Amazon Web Services", GCP: "Google Cloud Platform", QPS: "Queries Per Second",
    JVM: "Java Virtual Machine", SDK: "Software Development Kit",
    gRPC: "gRPC Remote Procedure Calls", LLM: "Large Language Model", K8s: "Kubernetes",
    SELECT: "SQL command to read data", USAGE: "Privilege to use a warehouse, database or schema",
    POST: "HTTP method for submitting data", GET: "HTTP method to retrieve a resource", DB: "Database", HTTPS: "Hypertext Transfer Protocol Secure",
    RFC: "Request for Comments", "Q&A": "Questions and Answers"
  };
  const pattern = new RegExp("\\b(" + Object.keys(names).join("|") + ")\\b", "g");
  const tip = document.createElement("div");
  tip.id = "term-tip";
  tip.role = "tooltip";
  tip.hidden = true;
  document.body.append(tip);
  let current;
  function hide() {
    current?.removeAttribute("aria-describedby");
    tip.hidden = true;
    current = null;
  }
  function show(el) {
    hide();
    current = el;
    const term = el.textContent;
    tip.textContent = names[term];
    el.setAttribute("aria-describedby",tip.id);
    tip.hidden = false;
    const r = el.getBoundingClientRect();
    const x = r.left + (r.width - tip.offsetWidth)/2;
    const y = r.top - tip.offsetHeight - 8;
    tip.style.left = Math.max(8,Math.min(x,innerWidth - tip.offsetWidth - 8)) + "px";
    tip.style.top = (y >= 6 ? y : r.bottom + 8) + "px";
  }
  document.addEventListener("pointerover", e => {
    const el = e.target.closest("abbr");
    if (el) show(el);
  });
  document.addEventListener("pointerout", e => {
    if (e.pointerType !== "touch" && e.target === current) hide();
  });
  document.addEventListener("focusin", e => e.target.matches("abbr") ? show(e.target) : hide());
  document.addEventListener("pointerdown", e => { if (!e.target.closest("abbr")) hide(); });
  document.addEventListener("click", e => {
    if (e.target.matches("abbr")) {
      if (e.target.closest("label")) e.preventDefault();
      show(e.target);
    }
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape") hide(); });
  addEventListener("scroll", hide, { passive: true });
  addEventListener("resize", hide);
  addEventListener("hashchange", hide);
  window.annotateTerms = root => {
    if (current && !current.isConnected) hide();
    const walk = document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walk.nextNode()) {
      if (!walk.currentNode.parentElement.closest("abbr,option,textarea,script,style,svg,pre,samp")) nodes.push(walk.currentNode);
    }
    for (const node of nodes) {
      const parts = node.data.split(pattern);
      if (parts.length === 1) continue;
      node.replaceWith(...parts.map((value,i) => {
        if (!(i%2)) return value;
        const el = document.createElement("abbr");
        el.textContent = value;
        el.dataset.full = names[value];
        el.setAttribute("aria-label",value + ", " + names[value]);
        if (!node.parentElement.closest("button,a,summary,label")) el.tabIndex = 0;
        return el;
      }));
    }
  };
})();
