(() => {
  const workflows = {
    release: "atlas/release",
    preview: "atlas/preview",
  };
  const digests = {
    original: "b4237c106a7758687af36c305eb334d83e67129f872ba6ed0a3841b019c4c511",
    rebuild: "13bf87104924eb487c315c6a09197e0427247dd77d64d4d0233dc79573e2b990",
  };
  const approved = { signature: "verified", workflow: "release", candidate: "original" };

  function evaluate({ signature, workflow, candidate }) {
    const signed = signature === "verified";
    const trusted = workflow === "release";
    const matched = digests[candidate] === digests.original;
    const allow = signed && trusted && matched;
    const signatureDetail = {
      verified: ["验证器已用受信任的密钥验签。", "The verifier checked the signature against a trusted key."],
      invalid: ["验签失败，这份证明的内容不可信。", "Signature verification failed. The statement cannot be trusted."],
      missing: ["仓库中没有这次构建的证明。", "The registry has no provenance for this build."],
    };
    const steps = [
      {
        label: ["验证构建证明", "Verify the attestation"],
        detail: signatureDetail[signature] || ["缺少验签结果。", "No signature result is available."],
        status: signed ? "pass" : "fail",
      },
      {
        label: ["核对构建身份", "Check the build identity"],
        detail: !signed
          ? ["需要先取得可信的构建身份。", "A verified statement is needed to establish the build identity."]
          : trusted
            ? ["atlas/release 有权构建生产版本。", "Policy authorizes atlas/release to build production releases."]
            : ["生产策略只接受 atlas/release。", "Production policy accepts only atlas/release."],
        status: !signed ? "skip" : trusted ? "pass" : "fail",
      },
      {
        label: ["核对制品摘要", "Match the artifact digest"],
        detail: !(signed && trusted)
          ? ["上一步已拦截发布，未比较摘要。", "An earlier check blocked the release before digest comparison."]
          : matched
            ? ["候选包和证明中的 SHA-256 摘要一致。", "The candidate's SHA-256 digest matches the signed subject."]
            : ["同一版本号下的两个包内容不同，摘要不匹配。", "The two packages share a version but have different digests."],
        status: !(signed && trusted) ? "skip" : matched ? "pass" : "fail",
      },
    ];
    const evidence = [
      "artifact = atlas-api@1.4.2",
      "signature = " + signature,
      "verified.workflow = " + (signed ? workflows[workflow] : "unavailable"),
      "verified.subject.sha256 = " + (signed ? digests.original : "unavailable"),
      "candidate.sha256 = " + digests[candidate],
    ].join("\n");
    return {
      allow,
      verdict: allow ? ["允许发布", "Release approved"] : ["阻止发布", "Release blocked"],
      steps,
      evidence,
    };
  }

  (window.securityLabs = window.securityLabs || {}).release = {
    title: ["制品发布", "Artifact promotion"],
    question: ["同一版本重新打包后，还能用原来的构建证明上线吗？", "Can a rebuilt package ship with its original attestation?"],
    context: [
      "Atlas 准备发布 API 1.4.2。生产环境只接受 atlas/release 构建的包，下载后的 SHA-256 摘要也必须与签名证明一致。",
      "Atlas is shipping API 1.4.2. Production accepts builds from atlas/release when the downloaded package matches the SHA-256 digest in the signed attestation.",
    ],
    exercise: [
      "先放行原始包，再切换到同版本的重打包。查看两份摘要，判断下一次构建需要留下什么证据。",
      "Approve the original package, then select the rebuild. Compare the digests and decide what evidence the next build needs to produce.",
    ],
    controls: [
      {
        id: "signature", label: ["构建证明", "Attestation"],
        options: [
          { value: "verified", label: ["签名有效", "Verified signature"] },
          { value: "invalid", label: ["签名无效", "Invalid signature"] },
          { value: "missing", label: ["证明缺失", "Missing attestation"] },
        ],
      },
      {
        id: "workflow", label: ["构建工作流", "Build workflow"],
        options: [
          { value: "release", label: ["atlas/release", "atlas/release"] },
          { value: "preview", label: ["atlas/preview", "atlas/preview"] },
        ],
      },
      {
        id: "candidate", label: ["待发布的包", "Release candidate"],
        options: [
          { value: "original", label: ["原始构建包", "Original build"] },
          { value: "rebuild", label: ["同版本重打包", "Same-version rebuild"] },
        ],
      },
    ],
    defaults: { ...approved, candidate: "rebuild" },
    evaluate,
    cases: [
      { label: ["发布工作流的原始包", "Original release build"], values: { ...approved }, allow: true },
      { label: ["同标签下的另一份包", "Different bytes, same tag"], values: { ...approved, candidate: "rebuild" }, allow: false },
      { label: ["预览工作流的有效签名", "Signed preview build"], values: { ...approved, workflow: "preview" }, allow: false },
      { label: ["签名无效的证明", "Invalid signature"], values: { ...approved, signature: "invalid" }, allow: false },
      { label: ["缺少证明的原始包", "Original without provenance"], values: { ...approved, signature: "missing" }, allow: false },
    ],
    source: { label: "SLSA · Verifying artifacts", url: "https://slsa.dev/spec/v1.2/verifying-artifacts" },
  };
})();
