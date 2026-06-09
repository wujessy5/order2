declare module 'pdf-parse' {
  interface PdfData {
    text: string;
    info: {
      [key: string]: any;
    };
    metadata: {
      [key: string]: any;
    };
  }

  function pdfParse(data: Buffer): Promise<PdfData>;

  export = pdfParse;
}
