// CertificateTemplate.tsx (or wherever your generateCertificateHTML is located)

export const generateCertificateHTML = (
  studentName: string,
  courseName: string,
  totalPoints: number | string,
  date: string,
  logoBase64: string | null, // <-- Must be Base64 for Web
  signatureBase64: string | null, // <-- Must be Base64 for Web
  t: (key: string) => string // <-- Added translation function
) => {
  const safeLogo = logoBase64 || 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=';
  const safeSig = signatureBase64 || 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=';

  // Localized Strings
  const tTitle = t("cert_completion_title") || "COMPLETION CERTIFICATE";
  const tPresentedTo = t("cert_presented_to") || "THIS CERTIFICATE IS PRESENTED TO";
  const tForCompleting = t("cert_for_completing") || "For excellently completing the required curriculum for";
  const tStatedIn = t("cert_stated_in") || "stated in the Guidelines with a total score of";
  const tPoints = t("points") || "points";
  const tDate = t("date_cer") || "DATE";
  const tSignature = t("signature") || "SIGNATURE";

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Great+Vibes&family=Montserrat:wght@400;700&display=swap');
          
          @page { size: A4 landscape; margin: 0; }
          
          body, html {
            margin: 0;
            padding: 0;
            width: 1123px;
            height: 794px;
            background-color: white !important;
            display: flex;
            justify-content: center;
            align-items: center;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          
          .certificate-container {
            width: 1060px;
            height: 730px;
            background: white !important;
            position: relative;
            box-sizing: border-box;
            border: 15px solid #005a66;
            padding: 50px;
            font-family: 'Montserrat', sans-serif;
            text-align: center;
          }

          .badge { position: absolute; top: -20px; right: 50px; width: 150px; height: 200px; }
          .header-text { margin-top: 20px; font-size: 50px; font-weight: 700; letter-spacing: 10px; color: #0b3d59; text-transform: uppercase; }
          .red-ribbon { background-color: #c92027; color: white; font-size: 18px; font-weight: bold; padding: 10px 40px; display: inline-block; margin-top: 30px; position: relative; letter-spacing: 2px; }
          .red-ribbon:before, .red-ribbon:after { content: ""; position: absolute; top: 0; border-bottom: 22px solid transparent; border-top: 22px solid transparent; }
          .red-ribbon:before { left: -20px; border-right: 20px solid #c92027; }
          .red-ribbon:after { right: -20px; border-left: 20px solid #c92027; }

          .student-name { font-family: 'Great Vibes', cursive; font-size: 90px; color: #0b3d59; margin: 30px 0; border-bottom: 2px solid #ccc; display: inline-block; padding: 0 40px; min-width: 500px; }
          .description { font-size: 20px; color: #333; max-width: 800px; margin: 0 auto; line-height: 1.6; }
          .footer { position: absolute; bottom: 50px; left: 50px; right: 50px; display: flex; justify-content: space-between; align-items: flex-end; }
          .signature-block { width: 250px; text-align: center; }
          .signature-line { border-bottom: 2px solid #0b3d59; margin-bottom: 10px; height: 60px; display: flex; justify-content: center; align-items: flex-end; }
          .signature-img { max-height: 50px; max-width: 200px; object-fit: contain; }
          .logo-img { position: absolute; top: 30px; left: 30px; max-width: 120px; max-height: 120px; object-fit: contain; }
        </style>
      </head>
      <body>
        <div class="certificate-container" id="cert-content">
          <img src="${safeLogo}" class="logo-img" onerror="this.style.display='none'" />
          <svg class="badge" viewBox="0 0 100 150">
             <polygon points="20,0 80,0 80,100 50,130 20,100" fill="#c92027" />
             <circle cx="50" cy="50" r="30" fill="#0b3d59" stroke="white" stroke-width="4"/>
             <polygon points="50,25 55,40 70,40 60,50 65,65 50,55 35,65 40,50 30,40 45,40" fill="white" />
          </svg>
          <div class="header-text">${tTitle.replace("\n", "<br/>")}</div>
          <div class="red-ribbon">${tPresentedTo}</div>
          <div class="student-name">${studentName}</div>
          <div class="description">
            ${tForCompleting} <b>${courseName}</b><br/>
            ${tStatedIn} <b>${totalPoints} ${tPoints}</b>.
          </div>
          <div class="footer">
            <div class="signature-block">
              <div class="signature-line"><span style="font-size: 20px; font-weight: bold; color: #0b3d59;">${date}</span></div>
              <div style="font-size: 14px; letter-spacing: 2px; color: #0b3d59;">${tDate}</div>
            </div>
            <div class="signature-block">
              <div class="signature-line"><img src="${safeSig}" class="signature-img" onerror="this.style.display='none'" /></div>
              <div style="font-size: 14px; letter-spacing: 2px; color: #0b3d59;">${tSignature}</div>
            </div>
          </div>
        </div>
      </body>
    </html>
  `;
};