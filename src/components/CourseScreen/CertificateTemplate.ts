// CertificateTemplate.tsx

export const generateCertificateHTML = (
  studentName: string,
  courseName: string,
  totalPoints: number | string,
  date: string,
  logoBase64: string | null, 
  signatureBase64: string | null, 
  tutorName: string, // Added tutorName
  t: (key: string) => string 
) => {
  const safeLogo = logoBase64 || 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=';
  const safeSig = signatureBase64 || 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=';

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
            margin: 0; padding: 0;
            width: 1123px; height: 794px;
            background-color: white;
            display: flex; justify-content: center; align-items: center;
            -webkit-print-color-adjust: exact;
          }
          
          .certificate-container {
            width: 1060px; height: 730px;
            position: relative;
            box-sizing: border-box;
            border: 15px solid #005a66;
            padding: 40px;
            font-family: 'Montserrat', sans-serif;
            text-align: center;
            display: flex; flex-direction: column; justify-content: space-between;
          }

          .logo-img { position: absolute; top: 40px; left: 40px; max-width: 140px; max-height: 100px; object-fit: contain; z-index: 10; }
          .badge { position: absolute; top: -15px; right: 60px; width: 120px; z-index: 10; }

          .content-wrap { margin-top: 60px; }
          .header-text { font-size: 45px; font-weight: 700; letter-spacing: 8px; color: #0b3d59; text-transform: uppercase; margin-bottom: 20px; padding: 0 150px; }
          
          .red-ribbon { background-color: #c92027; color: white; font-size: 16px; font-weight: bold; padding: 8px 35px; display: inline-block; position: relative; letter-spacing: 2px; }
          .red-ribbon:before { content: ""; position: absolute; left: -20px; top: 0; border-right: 20px solid #c92027; border-top: 19px solid transparent; border-bottom: 19px solid transparent; }
          .red-ribbon:after { content: ""; position: absolute; right: -20px; top: 0; border-left: 20px solid #c92027; border-top: 19px solid transparent; border-bottom: 19px solid transparent; }

          .student-name { font-family: 'Great Vibes', cursive; font-size: 85px; color: #0b3d59; margin: 25px 0; border-bottom: 2px solid #eee; display: inline-block; padding: 0 30px; min-width: 600px; }
          .description { font-size: 19px; color: #333; max-width: 850px; margin: 0 auto; line-height: 1.5; }
          
          .footer { display: flex; justify-content: space-around; align-items: flex-end; margin-bottom: 20px; }
          .signature-block { width: 300px; text-align: center; position: relative; }
          .signature-line { border-bottom: 2px solid #0b3d59; margin-bottom: 10px; min-height: 80px; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; }
          
          .tutor-name { font-family: 'Great Vibes', cursive; font-size: 32px; color: #0b3d59; margin-bottom: -10px; }
          .signature-img { max-height: 60px; max-width: 220px; object-fit: contain; }
          
          .label { font-size: 12px; letter-spacing: 2px; color: #0b3d59; font-weight: bold; text-transform: uppercase; }
        </style>
      </head>
      <body>
        <div class="certificate-container">
          <img src="${safeLogo}" class="logo-img" onerror="this.style.display='none'" />
          <svg class="badge" viewBox="0 0 100 150">
             <polygon points="20,0 80,0 80,100 50,130 20,100" fill="#c92027" />
             <circle cx="50" cy="50" r="30" fill="#0b3d59" stroke="white" stroke-width="4"/>
             <polygon points="50,25 55,40 70,40 60,50 65,65 50,55 35,65 40,50 30,40 45,40" fill="white" />
          </svg>

          <div class="content-wrap">
            <div class="header-text">${tTitle.replace("\n", "<br/>")}</div>
            <div class="red-ribbon">${tPresentedTo}</div>
            <br/>
            <div class="student-name">${studentName}</div>
            <div class="description">
              ${tForCompleting} <b>${courseName}</b><br/>
              ${tStatedIn} <b>${totalPoints} ${tPoints}</b>.
            </div>
          </div>

          <div class="footer">
            <div class="signature-block">
              <div class="signature-line">
                <span style="font-size: 22px; font-weight: bold; color: #0b3d59; margin-bottom: 5px;">${date}</span>
              </div>
              <div class="label">${tDate}</div>
            </div>
            
            <div class="signature-block">
              <div class="signature-line">
                ${tutorName ? `<div class="tutor-name">${tutorName}</div>` : ''}
                <img src="${safeSig}" class="signature-img" onerror="this.style.display='none'" />
              </div>
              <div class="label">${tSignature}</div>
            </div>
          </div>
        </div>
      </body>
    </html>
  `;
};