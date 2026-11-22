import { AlignmentType, BorderStyle, Document, HeadingLevel, LevelFormat, PageBreak, PageOrientation, Packer, Paragraph, ShadingType, Table, TableCell, TableLayoutType, TableRow, TextRun, VerticalAlign, WidthType } from 'docx';
import { dateRange, gradeLabel, headings, indicatorIntro, phases, phaseTimes, planFilename, planSchema, planTitle, shortDate, weekTitle, type Plan } from './model';
import { deliverFile } from '@/lib/download';

const PAGE_WIDTH = 16118;
const columns = [1451,1934,2095,2257,1934,4513,1934];
const border = {style:BorderStyle.SINGLE,size:4,color:'757575'};
const borders = {top:border,bottom:border,left:border,right:border};
const p = (text:string, bold=false) => new Paragraph({spacing:{after:60},children:[new TextRun({text,bold})]});
const numbered = (values:string[],reference:string) => values.map(text=>new Paragraph({numbering:{reference,level:0},spacing:{after:60},children:[new TextRun(text)]}));
const cell = (width:number, children:Paragraph[], shaded=false) => new TableCell({width:{size:width,type:WidthType.DXA},borders,verticalAlign:VerticalAlign.TOP,margins:{top:80,bottom:80,left:90,right:90},...(shaded?{shading:{fill:'E7EBF0',type:ShadingType.CLEAR}}:{}),children});
export function makeWordDocument(value:Plan) {
  const plan=planSchema.parse(value);
  const lists=plan.blocks.flatMap((_,i)=>['indicators','starter','main'].map(k=>({reference:`${k}-${i}`,levels:[{level:0,format:LevelFormat.DECIMAL,text:'%1.',alignment:AlignmentType.LEFT,style:{paragraph:{indent:{left:230,hanging:230}},run:{font:'Arial',size:20}}}]})));
  const children:(Paragraph|Table)[]=[
    new Paragraph({alignment:AlignmentType.CENTER,spacing:{after:80},children:[new TextRun({text:planTitle(plan),bold:true})]}),
    new Paragraph({alignment:AlignmentType.CENTER,spacing:{after:160},children:[new TextRun({text:weekTitle(plan.week),bold:true})]}),
  ];
  plan.blocks.forEach((b,i)=>{
    if(i) children.push(new Paragraph({children:[new PageBreak()]}));
    const header=[['ACADEMIC YEAR',plan.year],['WEEK ENDING',shortDate(plan.week.end_date)],['SUBJECT',plan.subject],['GRADE(S)',gradeLabel(b)],['GRADE SIZE',String(b.size)],['REFERENCES',b.references],['NAME OF Facilitator',b.facilitator]];
    children.push(new Table({width:{size:PAGE_WIDTH,type:WidthType.DXA},layout:TableLayoutType.FIXED,columnWidths:[3100,PAGE_WIDTH-3100],rows:header.map(([label,value])=>new TableRow({children:[cell(3100,[p(label,true)],true),cell(PAGE_WIDTH-3100,[p(value)])]}))}));
    children.push(p(''));
    const times=phaseTimes(b.duration);
    const activities=[p(phases[0],true),p(`(${times[0]} minutes)`,true),...numbered(b.starter_steps,`starter-${i}`),p(phases[1],true),p(`(${times[1]} minutes)`,true),...numbered(b.main_steps,`main-${i}`),new Paragraph({spacing:{after:60},children:[new TextRun({text:'Assessment: ',bold:true}),new TextRun(b.assessment_line.replace(/^assessment:\s*/i,''))]}),p(phases[2],true),p(`(${times[2]} minutes)`,true),p(b.plenary_text)];
    const content=[
      [p(`${shortDate(plan.week.start_date)} - ${shortDate(plan.week.end_date)}`),p(`Duration: ${b.duration} minutes`)],
      [p('STRAND:',true),p(b.strand),p('SUB-STRAND:',true),p(b.sub_strand)],
      [p('CONTENT STANDARD:',true),p(b.content_standard)],
      [p(indicatorIntro),...numbered(b.performance_indicators,`indicators-${i}`)],
      [p('CORE COMPETENCIES:',true),p(b.core_competencies),p('Key words:',true),p(b.key_words.join(', '))],activities,b.resources.map(r=>p(r)),
    ];
    children.push(new Table({width:{size:PAGE_WIDTH,type:WidthType.DXA},layout:TableLayoutType.FIXED,columnWidths:columns,rows:[
      new TableRow({tableHeader:true,children:headings.map((h,k)=>cell(columns[k],[p(h,true)],true))}),
      new TableRow({cantSplit:false,children:content.map((c,k)=>cell(columns[k],c))}),
    ]}));
  });
  return new Document({styles:{default:{document:{run:{font:'Arial',size:20},paragraph:{spacing:{after:60,line:240}}}}},numbering:{config:lists},sections:[{properties:{page:{size:{width:11906,height:16838,orientation:PageOrientation.LANDSCAPE},margin:{top:360,bottom:360,left:360,right:360}}},children}]});
}
export async function wordBlob(plan:Plan) { return Packer.toBlob(makeWordDocument(plan)); }
export async function downloadPlan(plan:Plan) { await deliverFile(await wordBlob(plan),planFilename(plan.week.week_number,plan.blocks.map(b=>b.grade))); }
