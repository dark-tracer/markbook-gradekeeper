import { strFromU8, unzipSync } from 'fflate';
import { XMLParser } from 'fast-xml-parser';
import { getDocumentProxy } from 'unpdf';
import { MAX_FILE } from './model';

export async function readDocument(file: File) {
  if (file.size === 0 || file.size > MAX_FILE) throw new Error('size');
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (/\.pdf$/i.test(file.name) && strFromU8(bytes.subarray(0,5)) === '%PDF-') {
    const pdf = await getDocumentProxy(bytes, { useSystemFonts: false, disableFontFace: true, isEvalSupported: false });
    try {
      if (pdf.numPages > 150) throw new Error('length');
      const pages: string[] = [];
      for (let n=1;n<=pdf.numPages;n++) {
        const page=await pdf.getPage(n);
        pages.push((await page.getTextContent()).items.map(i=>'str' in i ? i.str+(i.hasEOL?'\n':' ') : '').join(''));
        page.cleanup();
      }
      return pages.join('\n\n');
    } finally { await pdf.destroy(); }
  }
  if (/\.docx$/i.test(file.name) && bytes[0]===80 && bytes[1]===75) {
    const xml = unzipSync(bytes,{filter:f=>f.name==='word/document.xml' && f.originalSize<=16*1024*1024})['word/document.xml'];
    if (!xml) throw new Error('format');
    const raw = strFromU8(xml);
    if (/<!DOCTYPE|<!ENTITY/i.test(raw)) throw new Error('format');
    const parser = new XMLParser({ preserveOrder: true, parseTagValue: false, trimValues: false });
    const walk = (nodes: unknown): string => Array.isArray(nodes) ? nodes.map((node: Record<string, unknown>) => {
      const key=Object.keys(node).find(k=>k!==':@');
      if (!key) return '';
      if (key==='#text') return typeof node[key]==='string'?node[key]:'';
      if (key==='w:tab') return '\t';
      if (key==='w:br') return '\n';
      if (key==='w:pPr'||key==='w:rPr') return '';
      return walk(node[key])+({'w:tr':'\n','w:tc':' | ','w:p':'\n'}[key]??'');
    }).join('') : '';
    return walk(parser.parse(raw));
  }
  throw new Error('format');
}

export function textChunks(text: string, size = 24000) {
  const clean=text.trim();
  if (clean.length>288000) throw new Error('length');
  const chunks:string[]=[];
  let start=0;
  while(start<clean.length) {
    let end=Math.min(start+size,clean.length);
    if(end<clean.length) {
      const boundary=clean.lastIndexOf('\n',end);
      if(boundary>start+size/2) end=boundary+1;
    }
    chunks.push(clean.slice(start,end));
    if(end===clean.length) break;
    start=Math.max(start+1,end-900);
  }
  return chunks;
}
