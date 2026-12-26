/* TNCN QDND Offline V4.10 - man hinh chao, chon nam doc lap, cau hinh tham so co dinh theo nam.
   Chi doc gia tri da tinh trong hai trang tinh SQ-New va CN-New. */
"use strict";
const TNCN = (() => {
  const DB_NAME="tncn_qdnd_local_v3", STORE="app";
  const MONTHS=Array.from({length:12},(_,i)=>`Tháng ${String(i+1).padStart(2,"0")}`);
  const TYPE_NAME={SQ:"Sĩ quan",CN:"CN"};
  const CFG={
    // Lương, phụ cấp = tổng 3 cột dưới đây (tìm theo tên cột trong các dòng tiêu đề, không phụ thuộc vị trí cột).
    SQ:{sheet:"SQ-New",salary:[["Lương cấp bậc","luongcapbac"],["P.cấp chức vụ","pcapchucvu"],["P.cấp công vụ 25%","pcapcongvu"]]},
    CN:{sheet:"CN-New",salary:[["Lương cấp bậc","luongcapbac"],["P.cấp TNVK %","pcaptnvk"],["P.cấp công vụ 25%","pcapcongvu"]]}
  };
  const DEFAULT_TAX_CONFIGS=()=>({
    2025:{self:11000000,dependent:4400000,otherDeduction:0,brackets:[
      {limit:5000000,rate:5},{limit:10000000,rate:10},{limit:18000000,rate:15},
      {limit:32000000,rate:20},{limit:52000000,rate:25},{limit:80000000,rate:30},{limit:null,rate:35}
    ],legal:"Luật Thuế TNCN hiện hành và Nghị quyết 954/2020/UBTVQH14"},
    2026:{self:15500000,dependent:6200000,otherDeduction:0,brackets:[
      {limit:10000000,rate:5},{limit:30000000,rate:10},{limit:60000000,rate:20},
      {limit:100000000,rate:30},{limit:null,rate:35}
    ],legal:"Luật Thuế TNCN 109/2025/QH15 và Nghị quyết 110/2025/UBTVQH15"}
  });
  const DEFAULT_STATE=()=>({year:2026,taxConfigs:DEFAULT_TAX_CONFIGS(),dataByYear:{2026:{}}});
  let db, useLocalStorage=false, state=DEFAULT_STATE();
  let pending=null, previewType="SQ", importMonth=null, viewMonth=null, uploadMode=false;
  let annualMode="tax";
  let viewTransitionBusy=false;
  const activeMonths=()=>{state.dataByYear=state.dataByYear||{};const y=String(state.year);if(!state.dataByYear[y])state.dataByYear[y]={};return state.dataByYear[y]};
  const taxConfig=()=>state.taxConfigs?.[String(state.year)]||DEFAULT_TAX_CONFIGS()[String(state.year)]||DEFAULT_TAX_CONFIGS()["2026"];

  /* Loi co thong bao than thien de hien thi cho nguoi dung */
  class UserError extends Error{}
  const BAD_FILE="Không mở được file này. File có thể bị hỏng, đang đặt mật khẩu hoặc không phải bảng lương Excel (.xlsx hoặc .xls).";

  /* ---------- Luu tru tren may ---------- */
  async function openDB(){
    try{
      if(!window.indexedDB)throw new Error("none");
      db=await new Promise((resolve,reject)=>{
        const req=indexedDB.open(DB_NAME,1);
        req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE)};
        req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
      });
    }catch(_){useLocalStorage=true;}
  }
  function dbGet(key){
    if(useLocalStorage){try{return Promise.resolve(JSON.parse(localStorage.getItem(DB_NAME+"_"+key)||"null"))}catch{return Promise.resolve(null)}}
    return new Promise((resolve,reject)=>{const r=db.transaction(STORE,"readonly").objectStore(STORE).get(key);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
  }
  function dbPut(key,value){
    if(useLocalStorage){try{localStorage.setItem(DB_NAME+"_"+key,JSON.stringify(value));return Promise.resolve()}catch(e){return Promise.reject(e)}}
    return new Promise((resolve,reject)=>{const r=db.transaction(STORE,"readwrite").objectStore(STORE).put(value,key);r.onsuccess=()=>resolve();r.onerror=()=>reject(r.error)});
  }
  function dbClear(){
    if(useLocalStorage){localStorage.removeItem(DB_NAME+"_state");return Promise.resolve()}
    return new Promise((resolve,reject)=>{const r=db.transaction(STORE,"readwrite").objectStore(STORE).clear();r.onsuccess=()=>resolve();r.onerror=()=>reject(r.error)});
  }

  /* ---------- Tien ich ---------- */
  const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
  const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const money=n=>new Intl.NumberFormat("vi-VN").format(Number(n)||0);
  const parseMoneyInput=v=>{const digits=String(v??"").replace(/\D/g,"");return digits?Number(digits):0};
  const formatMoneyInput=v=>money(parseMoneyInput(v));
  function formatCurrencyField(el){
    if(!el||el.readOnly)return;
    const before=el.value.slice(0,el.selectionStart||0),digitsBefore=before.replace(/\D/g,"").length;
    const raw=el.value.replace(/\D/g,""),formatted=raw?new Intl.NumberFormat("vi-VN").format(Number(raw)):"";
    el.value=formatted;
    let pos=0,count=0;
    while(pos<formatted.length&&count<digitsBefore){if(/\d/.test(formatted[pos]))count++;pos++}
    try{el.setSelectionRange(pos,pos)}catch(_){}
  }
  const normalizeName=s=>String(s??"").normalize("NFC").replace(/\s+/g," ").trim();
  const keyName=s=>normalizeName(s).toLocaleLowerCase("vi");
  const normalizeUnit=v=>String(v??"").normalize("NFC").replace(/\s+/g," ").trim();
  const ic=(n,c="")=>`<svg class="ic ${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const monthLabel=k=>MONTHS[Number(k)-1]||`Tháng ${k}`;
  const typeLabel=t=>t==="SQ"?"SQ":"CN";

  /* ---------- Doc file XLSX ---------- */
  async function unzip(file){
    const buf=await file.arrayBuffer(), dv=new DataView(buf), u8=new Uint8Array(buf);
    const dec=new TextDecoder("utf-8");
    let eocd=-1;
    for(let i=u8.length-22;i>=Math.max(0,u8.length-65557);i--){if(dv.getUint32(i,true)===0x06054b50){eocd=i;break}}
    if(eocd<0)throw new UserError(BAD_FILE);
    const count=dv.getUint16(eocd+10,true), cdOffset=dv.getUint32(eocd+16,true);
    const entries=new Map();let p=cdOffset;
    for(let i=0;i<count;i++){
      if(dv.getUint32(p,true)!==0x02014b50)throw new UserError(BAD_FILE);
      const method=dv.getUint16(p+10,true), csize=dv.getUint32(p+20,true), nlen=dv.getUint16(p+28,true), elen=dv.getUint16(p+30,true), clen=dv.getUint16(p+32,true), lhoff=dv.getUint32(p+42,true);
      const name=dec.decode(u8.slice(p+46,p+46+nlen));entries.set(name,{method,csize,lhoff});p+=46+nlen+elen+clen;
    }
    async function get(name){
      const ent=entries.get(name);if(!ent)throw new UserError(BAD_FILE);
      const o=ent.lhoff, nl=dv.getUint16(o+26,true), el=dv.getUint16(o+28,true), start=o+30+nl+el, compressed=u8.slice(start,start+ent.csize);
      if(ent.method===0)return compressed.buffer.slice(compressed.byteOffset,compressed.byteOffset+compressed.byteLength);
      if(ent.method!==8)throw new UserError(BAD_FILE);
      if(typeof DecompressionStream==="undefined")throw new UserError("Trình duyệt hiện tại chưa mở được file Excel. Vui lòng dùng Google Chrome hoặc Microsoft Edge bản mới.");
      const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      return await new Response(stream).arrayBuffer();
    }
    return {entries,getText:async n=>dec.decode(await get(n)),has:n=>entries.has(n)};
  }
  function xml(text){const doc=new DOMParser().parseFromString(text,"application/xml");if(doc.getElementsByTagName("parsererror").length)throw new UserError(BAD_FILE);return doc}
  function children(el,local){return [...el.children].filter(x=>x.localName===local)}
  function colIndex(ref){let letters=(ref.match(/^[A-Z]+/i)||["A"])[0].toUpperCase(),n=0;for(const c of letters)n=n*26+c.charCodeAt(0)-64;return n-1}
  function cellValue(c,shared){
    const t=c.getAttribute("t"),v=children(c,"v")[0], inline=children(c,"is")[0];
    if(t==="inlineStr"&&inline)return [...inline.getElementsByTagName("t")].map(x=>x.textContent).join("");
    if(!v)return null;const raw=v.textContent;
    if(t==="s")return shared[Number(raw)]??"";
    if(t==="b")return raw==="1";
    if(t==="str"||t==="e")return raw;
    if(raw==="")return null;
    const n=Number(raw);return Number.isFinite(n)?n:raw;
  }
  async function readXlsx(file){
    const zip=await unzip(file);
    if(!zip.has("xl/workbook.xml"))throw new UserError(BAD_FILE);
    const workbook=xml(await zip.getText("xl/workbook.xml"));
    let shared=[];
    if(zip.has("xl/sharedStrings.xml")){
      const sdoc=xml(await zip.getText("xl/sharedStrings.xml"));
      shared=[...sdoc.getElementsByTagNameNS("*","si")].map(si=>[...si.getElementsByTagNameNS("*","t")].map(t=>t.textContent).join(""));
    }
    let rels={};
    if(zip.has("xl/_rels/workbook.xml.rels")){
      const rdoc=xml(await zip.getText("xl/_rels/workbook.xml.rels"));
      for(const rel of [...rdoc.getElementsByTagNameNS("*","Relationship")])rels[rel.getAttribute("Id")]=rel.getAttribute("Target");
    }
    const sheets={};
    for(const sh of [...workbook.getElementsByTagNameNS("*","sheet")]){
      const name=sh.getAttribute("name"), rid=sh.getAttribute("r:id")||sh.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships","id");
      let target=rels[rid];if(!target)continue;
      let path=target.startsWith("/")?target.slice(1):("xl/"+target).replace(/\/\.\//g,"/");
      const parts=[];for(const x of path.split("/")){if(x==="..")parts.pop();else if(x!==".")parts.push(x)}path=parts.join("/");
      if(!zip.has(path))continue;
      const sdoc=xml(await zip.getText(path)), grid=[];
      for(const row of [...sdoc.getElementsByTagNameNS("*","row")]){
        const ri=Number(row.getAttribute("r"))-1;if(!Number.isFinite(ri)||ri<0)continue;
        grid[ri]=grid[ri]||[];
        for(const c of children(row,"c")){const ci=colIndex(c.getAttribute("r"));grid[ri][ci]=cellValue(c,shared)}
      }
      // Ô gộp (ví dụ cột Đơn vị gộp nhiều dòng): chỉ ô đầu có giá trị, các dòng còn lại cần tra ngược về ô đầu.
      const refPos=ref=>{const m=/^([A-Z]+)(\d+)$/.exec(ref||"");return m?{r:Number(m[2])-1,c:colIndex(ref)}:null};
      grid.merges=[...sdoc.getElementsByTagNameNS("*","mergeCell")].map(x=>{const [a,b]=String(x.getAttribute("ref")||"").split(":");const p1=refPos(a),p2=refPos(b||a);return p1&&p2?{r1:p1.r,c1:p1.c,r2:p2.r,c2:p2.c}:null}).filter(Boolean);
      sheets[name]=grid;
    }
    return sheets;
  }
  /* ---------- Doc file .XLS (Excel 97-2003) va bang tinh XML, khong can thu vien ---------- */
  const OLD_XLS="File Excel này được lưu ở định dạng quá cũ (Excel 5/95) nên phần mềm chưa mở được. Đồng chí hãy mở file bằng Excel, chọn File → Save As → “Excel Workbook (*.xlsx)” rồi chọn lại file vừa lưu.";
  function readOle(buf){
    const u8=new Uint8Array(buf),dv=new DataView(buf);
    const SIG=[0xD0,0xCF,0x11,0xE0,0xA1,0xB1,0x1A,0xE1];
    if(u8.length<512||SIG.some((b,i)=>u8[i]!==b))throw new UserError(BAD_FILE);
    const ss=1<<dv.getUint16(0x1E,true),mss=1<<dv.getUint16(0x20,true);
    const nFat=dv.getUint32(0x2C,true),dirStart=dv.getUint32(0x30,true),cutoff=dv.getUint32(0x38,true),miniStart=dv.getUint32(0x3C,true),nMini=dv.getUint32(0x40,true);
    const END=0xFFFFFFFA,difat=[];
    for(let i=0;i<109;i++){const v=dv.getUint32(0x4C+i*4,true);if(v<END)difat.push(v)}
    let dif=dv.getUint32(0x44,true);const nDif=dv.getUint32(0x48,true);
    const secOff=x=>(x+1)*ss;
    for(let k=0;k<nDif&&dif<END;k++){const o=secOff(dif);if(o+ss>u8.length)break;for(let i=0;i<ss/4-1;i++){const v=dv.getUint32(o+i*4,true);if(v<END)difat.push(v)}dif=dv.getUint32(o+ss-4,true)}
    const fat=[];
    for(const x of difat.slice(0,nFat)){const o=secOff(x);if(o+ss>u8.length)continue;for(let i=0;i<ss/4;i++)fat.push(dv.getUint32(o+i*4,true))}
    const chain=start=>{const out=[];let x=start,g=0;while(x<END&&g++<2000000){out.push(x);x=fat[x]}return out};
    const readChain=(start,size)=>{
      const secs=chain(start),out=new Uint8Array(secs.length*ss);
      secs.forEach((x,i)=>{const o=secOff(x);if(o<u8.length)out.set(u8.subarray(o,Math.min(o+ss,u8.length)),i*ss)});
      return size==null?out:out.subarray(0,size);
    };
    const dir=readChain(dirStart),ents=[];
    for(let o=0;o+128<=dir.length;o+=128){
      const dd=new DataView(dir.buffer,dir.byteOffset+o,128),nl=dd.getUint16(0x40,true);if(!nl)continue;
      let name="";for(let i=0;i<(nl-2)/2;i++)name+=String.fromCharCode(dd.getUint16(i*2,true));
      ents.push({name,type:dd.getUint8(0x42),start:dd.getUint32(0x74,true),size:dd.getUint32(0x78,true)});
    }
    const root=ents.find(e=>e.type===5);let mini=null,miniFat=null;
    const getStream=e=>{
      if(e.size<cutoff&&root&&e.type===2){
        if(!mini){
          mini=readChain(root.start,root.size);
          const mf=readChain(miniStart,nMini*ss),mdv=new DataView(mf.buffer,mf.byteOffset,mf.byteLength);
          miniFat=[];for(let i=0;i<mf.length/4;i++)miniFat.push(mdv.getUint32(i*4,true));
        }
        const out=new Uint8Array(e.size);let x=e.start,pos=0,g=0;
        while(x<END&&pos<e.size&&g++<2000000){const o=x*mss;out.set(mini.subarray(o,o+Math.min(mss,e.size-pos)),pos);pos+=mss;x=miniFat[x]}
        return out;
      }
      return readChain(e.start,e.size);
    };
    return {ents,getStream};
  }
  function biffStr(d,pos,lenBytes){
    const dv=new DataView(d.buffer,d.byteOffset,d.byteLength);
    const cch=lenBytes===1?d[pos]:dv.getUint16(pos,true);pos+=lenBytes;
    const fl=d[pos++],wide=fl&1;let runs=0,extLen=0;
    if(fl&8){runs=dv.getUint16(pos,true);pos+=2}
    if(fl&4){extLen=dv.getUint32(pos,true);pos+=4}
    let t="";
    if(wide){for(let i=0;i<cch;i++)t+=String.fromCharCode(dv.getUint16(pos+i*2,true));pos+=cch*2}
    else{for(let i=0;i<cch;i++)t+=String.fromCharCode(d[pos+i]);pos+=cch}
    return {s:t,end:pos+runs*4+extLen};
  }
  /* Bảng chuỗi dùng chung (SST): chuỗi dài có thể bị cắt sang các bản ghi CONTINUE nên phải đọc theo từng đoạn. */
  function parseSst(segs){
    let si=0,pi=0;
    const ensure=()=>{while(si<segs.length&&pi>=segs[si].length){si++;pi=0}return si<segs.length};
    const b8=()=>{if(!ensure())throw new Error("sst");return segs[si][pi++]};
    const b16=()=>{const a=b8(),b=b8();return a|(b<<8)};
    const b32=()=>(b16()|(b16()<<16))>>>0;
    const skip=n=>{while(n>0&&ensure()){const k=Math.min(n,segs[si].length-pi);pi+=k;n-=k}};
    b32();const uniq=b32(),out=[];
    for(let i=0;i<uniq;i++){
      if(!ensure())break;
      const cch=b16(),fl=b8();let wide=fl&1,runs=0,extLen=0;
      if(fl&8)runs=b16();if(fl&4)extLen=b32();
      let t="",left=cch;
      while(left>0){
        if(pi>=segs[si].length){si++;pi=0;if(si>=segs.length)break;wide=segs[si][pi++]&1}
        const per=wide?2:1,take=Math.min(left,Math.floor((segs[si].length-pi)/per));
        if(take===0){si++;pi=0;if(si>=segs.length)break;wide=segs[si][pi++]&1;continue}
        for(let k=0;k<take;k++){if(wide){t+=String.fromCharCode(segs[si][pi]|(segs[si][pi+1]<<8));pi+=2}else t+=String.fromCharCode(segs[si][pi++])}
        left-=take;
      }
      skip(runs*4+extLen);out.push(t);
    }
    return out;
  }
  function readXlsBiff(buf){
    const ole=readOle(buf);
    if(ole.ents.some(e=>e.name==="EncryptedPackage"))throw new UserError(BAD_FILE);
    const ent=ole.ents.find(e=>e.name==="Workbook")||ole.ents.find(e=>e.name==="Book");
    if(!ent)throw new UserError(BAD_FILE);
    const u8=ole.getStream(ent),dv=new DataView(u8.buffer,u8.byteOffset,u8.byteLength);
    const rk=v=>{let x;if(v&2)x=(v|0)>>2;else{const b=new DataView(new ArrayBuffer(8));b.setUint32(4,(v&0xFFFFFFFC)>>>0,true);x=b.getFloat64(0,true)}return v&1?x/100:x};
    const sheets={},byOff=new Map();
    let sst=[],p=0,depth=0,grid=null,first=true,lastFormula=null;
    const put=(r,c,v)=>{(grid[r]||(grid[r]=[]))[c]=v};
    while(p+4<=u8.length){
      const id=dv.getUint16(p,true),n=dv.getUint16(p+2,true),o=p+4;
      if(o+n>u8.length)break;
      const d=u8.subarray(o,o+n);
      if(id===0x0809){
        if(first){first=false;if(dv.getUint16(o,true)!==0x0600)throw new UserError(OLD_XLS)}
        if(depth===0&&byOff.has(p)){grid=[];grid.merges=[];sheets[byOff.get(p)]=grid}
        depth++;
      }else if(id===0x000A){depth=Math.max(0,depth-1);if(depth===0)grid=null}
      else if(id===0x002F)throw new UserError(BAD_FILE);
      else if(id===0x0085){if(d[5]===0)byOff.set(dv.getUint32(o,true),biffStr(d,6,1).s)}
      else if(id===0x00FC){
        const segs=[d];let q=o+n;
        while(q+4<=u8.length&&dv.getUint16(q,true)===0x003C){const m=dv.getUint16(q+2,true);segs.push(u8.subarray(q+4,q+4+m));q+=4+m}
        try{sst=parseSst(segs)}catch(_){throw new UserError(BAD_FILE)}
        p=q;continue;
      }else if(grid){
        const r=n>=2?dv.getUint16(o,true):0,c=n>=4?dv.getUint16(o+2,true):0;
        if(id===0x00FD)put(r,c,sst[dv.getUint32(o+6,true)]??"");
        else if(id===0x0203)put(r,c,dv.getFloat64(o+6,true));
        else if(id===0x027E)put(r,c,rk(dv.getUint32(o+6,true)));
        else if(id===0x00BD){const cnt=(n-6)/6;for(let i=0;i<cnt;i++)put(r,c+i,rk(dv.getUint32(o+6+i*6,true)))}
        else if(id===0x0204)put(r,c,biffStr(d,6,2).s);
        else if(id===0x0006){
          if(dv.getUint16(o+12,true)===0xFFFF){const t=d[6];if(t===0)lastFormula={r,c};else if(t===1)put(r,c,d[8]!==0);else if(t===3)put(r,c,"")}
          else put(r,c,dv.getFloat64(o+6,true));
        }else if(id===0x0207){if(lastFormula){put(lastFormula.r,lastFormula.c,biffStr(d,0,2).s);lastFormula=null}}
        else if(id===0x0205){if(d[7]===0)put(r,c,d[6]!==0)}
        else if(id===0x00E5){const cnt=dv.getUint16(o,true);for(let i=0;i<cnt;i++){const k=o+2+i*8;grid.merges.push({r1:dv.getUint16(k,true),r2:dv.getUint16(k+2,true),c1:dv.getUint16(k+4,true),c2:dv.getUint16(k+6,true)})}}
      }
      p=o+n;
    }
    if(!Object.keys(sheets).length)throw new UserError(BAD_FILE);
    return sheets;
  }
  /* File .xls lưu dạng "XML Spreadsheet 2003" (một số phần mềm kế toán xuất ra). */
  function readSpreadsheetMl(text){
    const NS="urn:schemas-microsoft-com:office:spreadsheet";
    const at=(el,n)=>el.getAttribute("ss:"+n)||el.getAttributeNS(NS,n)||"";
    const doc=xml(text),sheets={};
    for(const ws of [...doc.getElementsByTagNameNS("*","Worksheet")]){
      const table=[...ws.children].find(x=>x.localName==="Table");if(!table)continue;
      const grid=[];grid.merges=[];let r=-1;
      for(const row of [...table.children].filter(x=>x.localName==="Row")){
        const ri=at(row,"Index");r=ri?Number(ri)-1:r+1;let c=-1;
        for(const cell of [...row.children].filter(x=>x.localName==="Cell")){
          const ci=at(cell,"Index");c=ci?Number(ci)-1:c+1;
          const data=[...cell.children].find(x=>x.localName==="Data");
          if(data){
            const t=at(data,"Type"),raw=data.textContent;let v=raw;
            if(t==="Number"){const x=Number(raw);v=Number.isFinite(x)?x:raw}else if(t==="Boolean")v=raw==="1";
            (grid[r]||(grid[r]=[]))[c]=v;
          }
          const ma=Number(at(cell,"MergeAcross")||0),md=Number(at(cell,"MergeDown")||0);
          if(ma||md)grid.merges.push({r1:r,c1:c,r2:r+md,c2:c+ma});
          c+=ma;
        }
      }
      sheets[ws.getAttribute("ss:Name")||ws.getAttributeNS(NS,"Name")||""]=grid;
    }
    if(!Object.keys(sheets).length)throw new UserError(BAD_FILE);
    return sheets;
  }
  /* Mở file Excel bất kể đuôi: .xlsx, .xls (Excel 97-2003) hoặc .xls dạng XML. */
  async function readWorkbook(file){
    const buf=await file.arrayBuffer(),u8=new Uint8Array(buf);
    if(u8[0]===0x50&&u8[1]===0x4B)return readXlsx(file);
    if(u8[0]===0xD0&&u8[1]===0xCF&&u8[2]===0x11&&u8[3]===0xE0)return readXlsBiff(buf);
    const head=new TextDecoder("utf-8").decode(u8.subarray(0,Math.min(u8.length,4096))).replace(/^﻿/,"").trimStart().toLowerCase();
    if(head.includes("urn:schemas-microsoft-com:office:spreadsheet"))return readSpreadsheetMl(new TextDecoder("utf-8").decode(u8));
    if(head.includes("<html")||head.includes("<table"))throw new UserError("File này thực chất là trang web được đổi đuôi thành .xls nên phần mềm chưa đọc được. Đồng chí hãy mở file bằng Excel, chọn File → Save As → “Excel Workbook (*.xlsx)” rồi chọn lại file vừa lưu.");
    throw new UserError(BAD_FILE);
  }
  /* ---- Nhận diện cột theo tên tiêu đề, không phụ thuộc vị trí ---- */
  const HEADER_ROWS=4;
  const fold=x=>String(x??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/gi,"d").toLowerCase().replace(/[^a-z0-9]/g,"");
  function headerCells(grid){
    const out=[];
    for(let r=0;r<HEADER_ROWS;r++){const row=grid[r]||[];for(let c=0;c<row.length;c++){const v=row[c];if(v!==null&&v!==undefined&&String(v).trim())out.push({col:c,row:r,text:String(v).replace(/\s+/g," ").trim(),key:fold(v)})}}
    return out.sort((a,b)=>a.col-b.col||a.row-b.row);
  }
  function findCol(cells,key){return cells.find(x=>x.key===key)||cells.find(x=>x.key.startsWith(key))||cells.find(x=>x.key.includes(key))||null}
  function findHeader(cells,aliases,{exclude=[]}={}){
    const blocked=new Set(exclude);
    const usable=cells.filter(x=>!blocked.has(x.col));
    for(const alias of aliases){const k=fold(alias);const exact=usable.find(x=>x.key===k);if(exact)return exact}
    for(const alias of aliases){const k=fold(alias);const hit=usable.find(x=>x.key.startsWith(k));if(hit)return hit}
    for(const alias of aliases){const k=fold(alias);const hit=usable.find(x=>x.key.includes(k));if(hit)return hit}
    return null;
  }
  function findBonusCols(cells){const seen=new Set();return cells.filter(x=>x.key.startsWith("thuong")&&!seen.has(x.col)&&seen.add(x.col))}
  function parsePeople(grid,type){
    const cfg=CFG[type], out=[], errors=[];
    if(!grid)throw new UserError(`Không tìm thấy trang tính “${cfg.sheet}” trong file.`);
    const hc=headerCells(grid), salCols=[], missing=[];
    for(const [label,key] of cfg.salary){const f=findCol(hc,key);if(f)salCols.push({label,text:f.text,col:f.col});else missing.push(label)}
    if(missing.length)throw new UserError(`Không tìm thấy cột ${missing.map(x=>`“${x}”`).join(", ")} ở trang tính ${cfg.sheet}. Vui lòng kiểm tra tên cột trong ${HEADER_ROWS} dòng tiêu đề đầu của bảng lương.`);

    // Xác định tất cả cột nghiệp vụ bằng tên tiêu đề. Tuyệt đối không dùng số thứ tự cột cố định:
    // khi bảng lương có thêm/bớt cột Thưởng, các cột phía sau vẫn được đọc đúng.
    const sttHead=findHeader(hc,["STT","Số thứ tự","Số TT"]);
    const nameHead=findHeader(hc,["Họ và tên","Họ tên","Họ & Tên","Họ tên quân nhân"]);
    if(!sttHead||!nameHead||sttHead.col===nameHead.col){
      throw new UserError(`Không nhận diện được cột STT và Họ tên ở trang tính ${cfg.sheet}. Vui lòng kiểm tra lại dòng tiêu đề của bảng lương.`);
    }
    const bhxhHead=findHeader(hc,["BHXH","Bảo hiểm xã hội"]);
    const bhytHead=findHeader(hc,["BHYT","Bảo hiểm y tế"],{exclude:bhxhHead?[bhxhHead.col]:[]});
    const dependentHead=findHeader(hc,["Số người giảm trừ","Số người phụ thuộc","Người phụ thuộc","Số NPT","NPT"]);
    if(!bhxhHead||!bhytHead||!dependentHead){
      const absent=[];if(!bhxhHead)absent.push("BHXH");if(!bhytHead)absent.push("BHYT");if(!dependentHead)absent.push("Số người giảm trừ/người phụ thuộc");
      throw new UserError(`Chưa nhận diện được ${absent.join(", ")} ở trang tính ${cfg.sheet}. Ứng dụng dừng nhập để tránh đưa nhầm số liệu sang khoản khác. Vui lòng kiểm tra tiêu đề cột trong bảng lương.`);
    }
    const bonusCols=findBonusCols(hc).map(x=>({text:x.text,col:x.col}));
    // Cột Đơn vị: không nhận nhầm "Đơn vị tính" hoặc nội dung ghi chú.
    const unitHead=findHeader(hc,["Đơn vị","ĐV"]);
    const unitCol=unitHead&&!unitHead.key.startsWith("donvitinh")?unitHead.col:-1;
    const unitAt=ri=>{
      if(unitCol<0)return "";
      let v=(grid[ri]||[])[unitCol];
      if((v===undefined||v===null||String(v).trim()==="")&&grid.merges){
        const mg=grid.merges.find(g=>g.c1<=unitCol&&unitCol<=g.c2&&g.r1<=ri&&ri<=g.r2);
        if(mg)v=(grid[mg.r1]||[])[mg.c1];
      }
      return normalizeUnit(v);
    };
    const numeric=(row,idx,label,stt,name)=>{
      const v=row[idx];
      if(v===null||v===undefined||v==="")return 0;
      if(typeof v==="number"&&Number.isFinite(v))return v;
      const str=String(v).trim();
      if(/^#(VALUE!|N\/A|REF!|DIV\/0!|NAME\?|NUM!|NULL!)/i.test(str)){errors.push({stt,name,field:label,error:str});return null}
      const normalized=str.replace(/\s/g,"").replace(/,(?=\d{3}(?:\D|$))/g,"");
      const n=Number(normalized);if(Number.isFinite(n))return n;
      errors.push({stt,name,field:label,error:"Giá trị không phải số"});return null;
    };
    const addAll=(row,cols,stt,name)=>{const v=cols.map(c=>numeric(row,c.col,c.text,stt,name));return v.some(x=>x===null)?null:Math.round(v.reduce((a,b)=>a+b,0)*100)/100};
    for(let ri=HEADER_ROWS;ri<grid.length;ri++){
      const row=grid[ri]||[];
      const sttRaw=row[sttHead.col], nameRaw=row[nameHead.col];
      const stt=Number(sttRaw);
      if(!Number.isInteger(stt)||stt<=0)continue;
      if(typeof nameRaw!=="string")continue;
      const name=normalizeName(nameRaw);
      if(!name||/^#(REF!|VALUE!|N\/A|DIV\/0!|NAME\?|NUM!|NULL!)/i.test(name))continue;
      if(["cộng:","cộng","sl","stt","chênh lệch so với bảng lương"].includes(keyName(name)))continue;
      const salary=addAll(row,salCols,stt,name), bonus=addAll(row,bonusCols,stt,name);
      const otherIncome=0;
      const taxable=(salary===null||bonus===null)?null:Math.round((salary+bonus+otherIncome)*100)/100;
      const bhxh=numeric(row,bhxhHead.col,"BHXH",stt,name), bhyt=numeric(row,bhytHead.col,"BHYT",stt,name);
      const dependents=numeric(row,dependentHead.col,"Số người phụ thuộc",stt,name);
      out.push({stt,name,type,unit:unitAt(ri),salary,bonus,otherIncome,taxableIncome:taxable,bhxh,bhyt,dependents:dependents===null?null:Math.max(0,Math.floor(dependents)),otherDeduction:null,taxReduction:0,taxPaid:0});
    }
    return {people:out,errors,duplicates:findDupes(out),cols:{stt:{text:sttHead.text,col:sttHead.col},name:{text:nameHead.text,col:nameHead.col},salary:salCols,bonus:bonusCols,bhxh:{text:bhxhHead.text,col:bhxhHead.col},bhyt:{text:bhytHead.text,col:bhytHead.col},dependents:{text:dependentHead.text,col:dependentHead.col},unit:unitHead?{text:unitHead.text,col:unitHead.col}:null}};
  }
  function findDupes(list){const seen=new Set(),d=[];for(const p of list){const k=keyName(p.name);if(seen.has(k))d.push(p.name);seen.add(k)}return d}
  function countIssues(list){let n=0;for(const p of list)for(const f of ["salary","bonus","taxableIncome","bhxh","bhyt","dependents"])if(p[f]===null||p[f]===undefined)n++;return n}

  /* ---------- Am thanh thong bao noi bo, hoat dong ngoai tuyen ---------- */
  let noticeAudio=null, audioUnlocked=false, soundEnabled=true, lastSoundAt=0;
  function unlockNoticeAudio(){
    if(audioUnlocked)return;
    try{
      const Ctx=window.AudioContext||window.webkitAudioContext;
      if(!Ctx)return;
      noticeAudio=new Ctx();
      if(noticeAudio.state==="suspended")noticeAudio.resume().catch(()=>{});
      audioUnlocked=true;
    }catch(_){/* May khong ho tro am thanh: van hien thong bao bang hinh anh */}
  }
  document.addEventListener("pointerdown",unlockNoticeAudio,{once:true,capture:true});
  document.addEventListener("keydown",unlockNoticeAudio,{once:true,capture:true});
  function playNoticeSound(kind="success"){
    if(!soundEnabled||!noticeAudio||noticeAudio.state!=="running")return;
    const now=Date.now();if(now-lastSoundAt<180)return;lastSoundAt=now;
    const patterns={
      success:[[660,0],[880,0.105],[1046,0.21]],
      info:[[587,0],[740,0.12]],
      warn:[[740,0],[587,0.15]],
      error:[[440,0],[330,0.17]],
      danger:[[392,0],[294,0.18]]
    };
    const ctx=noticeAudio, start=ctx.currentTime+0.015;
    (patterns[kind]||patterns.info).forEach(([freq,delay])=>{
      const osc=ctx.createOscillator(),gain=ctx.createGain();
      osc.type="sine";osc.frequency.setValueAtTime(freq,start+delay);
      gain.gain.setValueAtTime(0.0001,start+delay);
      gain.gain.exponentialRampToValueAtTime(0.075,start+delay+0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001,start+delay+0.19);
      osc.connect(gain);gain.connect(ctx.destination);
      osc.start(start+delay);osc.stop(start+delay+0.2);
    });
  }

  /* ---------- Hop thoai dung chung ---------- */
  let msgResolve=null, msgValidate=null;
  const ICON_OF={success:"check-circle",info:"info",warn:"warn",error:"x-circle",danger:"trash",edit:"edit"};
  function msgIsOpen(){return $("#msgDialog").classList.contains("open")}
  function openMsg({type="info",title="",text="",ok="Đã hiểu",cancel=null,body=null,validate=null,onOpen=null}){
    if(msgResolve)closeMsg(false);
    return new Promise(res=>{
      msgResolve=res;msgValidate=validate;
      $("#msgBox").className="msg-dialog t-"+type;
      $("#msgIcon").innerHTML=ic(ICON_OF[type]||"info");
      $("#msgTitle").textContent=title;$("#msgText").textContent=text;$("#msgText").hidden=!text;
      const b=$("#msgBody");b.innerHTML=body||"";b.hidden=!body;if(onOpen)onOpen();
      const er=$("#msgError");er.hidden=true;er.textContent="";
      const okb=$("#msgOk");okb.textContent=ok;okb.className="btn "+(type==="danger"?"danger":"primary");
      const cb=$("#msgCancel");cb.hidden=!cancel;cb.textContent=cancel||"";
      const d=$("#msgDialog");d.classList.add("open");d.setAttribute("aria-hidden","false");
      playNoticeSound(type==="danger"?"danger":type);
      setTimeout(()=>{(b.querySelector("input")||(type==="danger"&&cancel?cb:okb)).focus()},30);
    });
  }
  function closeMsg(result){
    const d=$("#msgDialog");d.classList.remove("open");d.setAttribute("aria-hidden","true");
    const r=msgResolve;msgResolve=null;msgValidate=null;if(r)r(result);
  }
  function submitMsg(){
    if(msgValidate){const err=msgValidate();if(err){const er=$("#msgError");er.textContent=err;er.hidden=false;return}}
    closeMsg(true);
  }
  const notify=(type,title,text,ok="Đã hiểu")=>openMsg({type,title,text,ok});
  const ask=(o)=>openMsg(o);
  function toast(text,type="success"){
    const z=$("#toastZone"),t=document.createElement("div");
    const toastIcon=type==="success"?"check-circle":type==="error"?"x-circle":type==="warn"?"alert-triangle":"info";
    t.className="toast t-"+type;t.innerHTML=ic(toastIcon)+`<span>${esc(text)}</span>`;
    z.appendChild(t);playNoticeSound(type==="danger"?"danger":type);
    setTimeout(()=>t.classList.add("out"),3200);setTimeout(()=>t.remove(),3600);
  }

  /* ---------- Man hinh ---------- */
  async function loadState(){
    const saved=await dbGet("state");
    state=sanitizeState(saved)||DEFAULT_STATE();
    $("#welcomeYear").value=String(state.year||2026);
    updateWelcomeYearNote();
    $("#yearBadge").textContent=state.year||2026;
    renderSettings();
  }
  function sanitizeState(o){
    if(!o||typeof o!=="object")return null;
    const s=DEFAULT_STATE();
    if(Number.isInteger(o.year))s.year=o.year;
    const defaults=DEFAULT_TAX_CONFIGS();
    if(o.taxConfigs&&typeof o.taxConfigs==="object"){
      for(const [y,incoming] of Object.entries(o.taxConfigs)){
        if(!/^20\d{2}$/.test(y)||!incoming||typeof incoming!=="object")continue;
        const fallback=defaults[y]||defaults["2026"];
        s.taxConfigs[y]={...fallback,...incoming,brackets:Array.isArray(incoming.brackets)&&incoming.brackets.length?incoming.brackets:fallback.brackets.map(b=>({...b}))};
      }
    }
    if(o.dataByYear&&typeof o.dataByYear==="object"){
      for(const [y,source] of Object.entries(o.dataByYear)){
        if(/^20\d{2}$/.test(y)&&source&&typeof source==="object")s.dataByYear[y]=sanitizeMonths(source);
      }
    }else if(o.months&&typeof o.months==="object"){
      s.dataByYear[String(s.year)]=sanitizeMonths(o.months);
    }
    if(!s.dataByYear[String(s.year)])s.dataByYear[String(s.year)]={};
    if(!s.taxConfigs[String(s.year)]){
      const fallback=defaults[String(s.year)]||defaults["2026"];
      s.taxConfigs[String(s.year)]={...fallback,brackets:fallback.brackets.map(b=>({...b})),
        legal:defaults[String(s.year)]?.legal||`Cấu hình khởi tạo theo bộ tham số năm 2026. Vui lòng kiểm tra, cập nhật quy định áp dụng cho năm ${s.year}.`};
    }
    return s;
  }
  function sanitizeMonths(source){
    const months={};
    for(const [k,b] of Object.entries(source||{})){
      if(!/^(?:[1-9]|1[0-2])$/.test(k)||!b||typeof b!=="object")continue;
      months[k]={...b,month:Number(k),SQ:Array.isArray(b.SQ)?b.SQ:[],CN:Array.isArray(b.CN)?b.CN:[],fileName:b.fileName||"(không rõ tên file)"};
      for(const t of ["SQ","CN"])for(const p of months[k][t]){
        if(p&&p.salary===undefined){p.salary=p.taxableIncome??null;p.bonus=0;months[k].legacy=true}
        if(p){p.otherIncome=Number(p.otherIncome)||0;if(p.otherDeduction===undefined)p.otherDeduction=null;p.taxReduction=Number(p.taxReduction)||0;p.taxPaid=Number(p.taxPaid)||0}
      }
    }
    return months;
  }
  async function persist(){await dbPut("state",state)}
  const TITLES={home:"Tổng quan",import:"Nhập dữ liệu lương",monthly:"Thuế TNCN theo tháng",annual:"Tổng hợp năm",settings:"Cấu hình thuế"};
  function updateWelcomeYearNote(){
    const y=String($("#welcomeYear").value||state.year||2026);
    const months=state.dataByYear?.[y]||{},count=Object.keys(months).length;
    $("#welcomeYearNote").textContent=count
      ?`Năm ${y} đã có ${count}/12 tháng dữ liệu trên máy này. Bắt đầu sẽ mở lại dữ liệu hiện có.`
      :`Năm ${y} chưa có dữ liệu. Khi bắt đầu, năm này sẽ là một bộ dữ liệu mới, độc lập với các năm khác.`;
  }
  async function startSelectedYear(){
    const y=String($("#welcomeYear").value||"2026");
    if(!/^20\d{2}$/.test(y)){notify("warn","Năm quyết toán chưa hợp lệ","Vui lòng chọn năm quyết toán.");return}
    state.dataByYear=state.dataByYear||{};
    state.taxConfigs=state.taxConfigs||{};
    if(!state.dataByYear[y])state.dataByYear[y]={};
    if(!state.taxConfigs[y]){
      const defaults=DEFAULT_TAX_CONFIGS(),fallback=defaults[y]||defaults["2026"];
      state.taxConfigs[y]={...fallback,brackets:fallback.brackets.map(b=>({...b})),
        legal:defaults[y]?.legal||`Cấu hình khởi tạo theo bộ tham số năm 2026. Vui lòng kiểm tra, cập nhật quy định áp dụng cho năm ${y}.`};
    }
    state.year=Number(y);
    try{await persist()}catch(_){notify("error","Không thể mở kỳ quyết toán","Chưa lưu được lựa chọn năm trên máy này. Vui lòng thử lại.");return}
    $("#yearBadge").textContent=y;
    $("#welcomeScreen").hidden=true;
    $("#appLayout").hidden=false;
    const topbar=$(".topbar");if(topbar)document.documentElement.style.setProperty("--topbar-h",topbar.offsetHeight+"px");
    renderSettings();
    await renderAll();
    showView("home");
  }
  async function exitToWelcome(){
    if(pending){
      const leave=await ask({type:"warn",title:"Rời màn hình làm việc?",text:"File lương đang xem trước chưa được lưu. Nếu thoát, phần xem trước này sẽ bị bỏ.",ok:"Thoát",cancel:"Ở lại"});
      if(!leave)return;
      pending=null;
    }
    try{await persist()}catch(_){}
    $("#welcomeYear").value=String(state.year||2026);
    updateWelcomeYearNote();
    $("#appLayout").hidden=true;
    $("#welcomeScreen").hidden=false;
    window.scrollTo({top:0});
  }
  async function showView(v){
    if(viewTransitionBusy)return;
    if(v!=="import"&&$("#view-import")?.classList.contains("active")&&pending){
      viewTransitionBusy=true;
      const leave=await ask({type:"warn",title:"Bảng lương đang được kiểm tra",text:`Đồng chí đang xem trước dữ liệu của ${monthLabel(pending.month)} nhưng chưa xác nhận lưu. Nếu chuyển màn hình, phần xem trước này sẽ được đóng và cần chọn lại file để tiếp tục. Đồng chí có muốn rời màn hình nhập dữ liệu lương không?`,ok:"Rời màn hình",cancel:"Tiếp tục kiểm tra"});
      viewTransitionBusy=false;
      if(!leave)return;
      pending=null;$("#saveImport").disabled=true;resetUploadUI();
    }
    $$(".view").forEach(x=>x.classList.toggle("active",x.id==="view-"+v));
    $$(".nav").forEach(x=>x.classList.toggle("active",x.dataset.view===v));
    const annualOpen=v==="annual";
    $("#annualSubmenu").hidden=!annualOpen;
    $("#annualNav").setAttribute("aria-expanded",annualOpen?"true":"false");
    $$(".nav-sub").forEach(x=>x.classList.toggle("active",annualOpen&&x.dataset.annualMode===annualMode));
    $("#pageTitle").textContent=v==="annual"?(annualMode==="tax"?"Tổng thuế TNCN của năm":"Tổng số NHL trong năm"):TITLES[v];
    if(v==="import")renderImport();if(v==="monthly")renderMonthlyPage();if(v==="annual")renderAnnual();if(v==="settings")renderSettings();
    window.scrollTo({top:0});
  }
  function setup(){
    initUnitFilters();
    $$(".nav[data-view]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.view)));
    $("#startYearBtn").addEventListener("click",startSelectedYear);
    $("#welcomeYear").addEventListener("change",updateWelcomeYearNote);
    $("#exitToWelcome").addEventListener("click",exitToWelcome);
    $("#soundToggle").addEventListener("click",()=>{
      soundEnabled=!soundEnabled;
      $("#soundToggle").setAttribute("aria-pressed",soundEnabled?"true":"false");
      $("#soundToggle").title=soundEnabled?"Tắt âm thanh thông báo":"Bật âm thanh thông báo";
      $("#soundToggleText").textContent=soundEnabled?"Âm thanh: Bật":"Âm thanh: Tắt";
      if(soundEnabled){unlockNoticeAudio();playNoticeSound("success");toast("Đã bật âm thanh thông báo.","success")}
      else toast("Đã tắt âm thanh thông báo.","info");
    });
    $$(".nav-sub").forEach(b=>b.addEventListener("click",()=>{annualMode=b.dataset.annualMode;showView("annual")}));
    $$("[data-go]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.go)));
    $("#excelFile").addEventListener("change",handleFile);
    $("#importGrid").addEventListener("click",e=>{const c=e.target.closest(".mcard");if(c)selectImportMonth(c.dataset.m)});
    $("#monthlyGrid").addEventListener("click",e=>{const c=e.target.closest(".mcard");if(c)selectViewMonth(c.dataset.m)});
    $("#importHead").addEventListener("click",onImportHead);
    $("#monthlyHead").addEventListener("click",e=>{const b=e.target.closest("[data-act]");if(b&&viewMonth)goImport(viewMonth,true)});
    $("#monthlyEmptyBtn").addEventListener("click",()=>{if(viewMonth)goImport(viewMonth,false)});
    $("#saveImport").addEventListener("click",saveImport);
    $("#dialogContinue").addEventListener("click",closeImportDialog);
    $("#importDialog").addEventListener("click",e=>{if(e.target.id==="importDialog")closeImportDialog()});
    $("#msgOk").addEventListener("click",submitMsg);
    $("#msgCancel").addEventListener("click",()=>closeMsg(false));
    $("#msgDialog").addEventListener("click",e=>{if(e.target.id==="msgDialog")closeMsg(false)});
    $("#msgBody").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();submitMsg()}});
    document.addEventListener("keydown",e=>{
      if(e.key!=="Escape")return;
      if(msgIsOpen())closeMsg(false);else if($("#importDialog").classList.contains("open"))closeImportDialog();
    });
    ["typeFilter","monthlySearch"].forEach(id=>$("#"+id).addEventListener("input",renderMonthly));
    ["importType","importSearch"].forEach(id=>$("#"+id).addEventListener("input",renderImportList));
    ["annualTaxType","annualTaxSearch","annualPeopleType","annualPeopleSearch"].forEach(id=>$("#"+id).addEventListener("input",renderAnnual));
    $("#previewTables").addEventListener("click",onPreviewClick);
    $("#msgBody").addEventListener("input",updEditTotal);
    $("#monthlyResults").addEventListener("click",e=>{if(e.target.closest("[data-tax-config]")){showView("settings");return}onMonthlyClick(e)});
    $("#importSavedList").addEventListener("click",onMonthlyClick);
    $("#annualResults").addEventListener("click",onAnnualClick);
    $("#annualTaxConfig").addEventListener("click",e=>{if(e.target.closest("[data-tax-config]"))showView("settings")});
    $("#saveSettings").addEventListener("click",saveSettings);
    ["settingSelf","settingDependent","settingOtherDeduction"].forEach(id=>$("#"+id).addEventListener("input",e=>formatCurrencyField(e.target)));
    $("#bracketEditor").addEventListener("input",e=>{if(e.target.classList.contains("br-limit"))formatCurrencyField(e.target)});
    $("#addBracket").addEventListener("click",addBracket);
    $("#exportAnnual").addEventListener("click",exportAnnual);
    $("#exportAnnualTax").addEventListener("click",exportAnnualTax);
    $("#exportMonthly").addEventListener("click",exportMonthly);
    $("#backupData").addEventListener("click",backup);
    $("#restoreFile").addEventListener("change",restore);
    $("#clearData").addEventListener("click",clearData);
  }

  /* ---------- Nhap file ---------- */
  function setStep(n){const s=$("#importSteps");if(s)s.dataset.step=String(n)}
  async function handleFile(e){
    const input=e.target,file=input.files[0];
    pending=null;$("#saveImport").disabled=true;
    if(!file||!importMonth){setStep(2);$("#previewTables").innerHTML='<div class="empty">Chọn file Excel để xem danh sách.</div>';return}
    setStep(2);$("#previewTables").innerHTML='<div class="empty">Đang đọc file, vui lòng chờ...</div>';
    const ext=file.name.toLowerCase().split(".").pop();
    if(ext!=="xlsx"&&ext!=="xls"){
      fileError("Phần mềm chỉ mở được file Excel (đuôi .xlsx hoặc .xls). Đồng chí vui lòng chọn lại đúng file bảng lương.","File chưa đúng loại");input.value="";return;
    }
    try{
      const sheets=await readWorkbook(file);
      if(!sheets["SQ-New"]||!sheets["CN-New"])throw new UserError("Bảng lương chưa đúng mẫu: file cần có đủ hai trang tính tên “SQ-New” và “CN-New”. Vui lòng kiểm tra lại file đã chọn.");
      const sq=parsePeople(sheets["SQ-New"],"SQ"),cn=parsePeople(sheets["CN-New"],"CN");
      if(!sq.people.length&&!cn.people.length)throw new UserError("Không tìm thấy danh sách Đồng chí trong bảng lương. Vui lòng kiểm tra đã chọn đúng file và đúng tháng chưa.");
      const month=Number(importMonth);
      pending={month,fileName:file.name,importedAt:new Date().toISOString(),SQ:sq.people,CN:cn.people,schema:2,cols:{SQ:sq.cols,CN:cn.cols}};
      $("#fileMessage").textContent=`Đã chọn bảng lương: ${file.name}`;
      previewType="SQ";renderPreview();$("#saveImport").disabled=false;setStep(3);
      if(!sq.cols.unit&&!cn.cols.unit)setTimeout(()=>toast("Không tìm thấy cột “Đơn vị” trong bảng lương nên danh sách chưa có đơn vị để lọc.","warn"),700);
      showImportDialog(sq.people.length,cn.people.length,month,countIssues(sq.people)+countIssues(cn.people),findDupes(sq.people).length+findDupes(cn.people).length);
    }catch(err){
      fileError(err instanceof UserError?err.message:"Không đọc được file này. Vui lòng thử lại hoặc chọn một file bảng lương khác.");
    }finally{input.value=""}
  }
  function showImportDialog(sq,cn,month,issues,duplicates){
    $("#dialogSQ").textContent=sq;$("#dialogCN").textContent=cn;$("#dialogTotal").textContent=sq+cn;
    $("#dialogMonth").textContent=`${monthLabel(month)} · ${pending?.fileName||"Bảng lương đã chọn"}`;
    const warning=$("#dialogWarning");
    if(issues||duplicates){
      warning.hidden=false;
      const parts=[];if(issues)parts.push(`${issues} ô còn thiếu số liệu`);if(duplicates)parts.push(`${duplicates} trường hợp trùng họ tên`);
      warning.textContent=`Lưu ý: có ${parts.join(" và ")}. Hãy xem kỹ trong danh sách trước khi xác nhận.`;
    }else{warning.hidden=true;warning.textContent=""}
    const dlg=$("#importDialog");dlg.classList.add("open");dlg.setAttribute("aria-hidden","false");
    $("#dialogContinue").focus();
  }
  function closeImportDialog(){
    const dlg=$("#importDialog");dlg.classList.remove("open");dlg.setAttribute("aria-hidden","true");
    document.querySelector("#previewTables").scrollIntoView({behavior:"smooth",block:"start"});
  }
  function fileError(msg,title="Chưa đọc được bảng lương"){
    setStep(2);$("#fileMessage").textContent="Chưa chọn được file hợp lệ.";$("#previewSummary").textContent="Chưa có danh sách để kiểm tra";
    $("#previewTables").innerHTML=`<div class="empty error">${esc(msg)}</div>`;
    notify("error",title,msg,"Đóng");
  }

  /* ---------- Bo loc theo Don vi (ĐV) kieu Excel: chon nhieu don vi cung luc ---------- */
  const UF={};
  const UF_EMPTY="(Chưa có đơn vị)";
  const UF_APPLY={monthly:()=>renderMonthly(),import:()=>renderImportList(),annualTax:()=>renderAnnualTax(),annualPeople:()=>renderAnnualPeople()};
  const ufState=scope=>UF[scope]||(UF[scope]={sel:null,units:[],draft:null,open:false,q:""});
  const unitKey=u=>{const t=normalizeUnit(u);return t?keyName(t):""};
  function ufPass(scope,unit){const s=ufState(scope).sel;return !s||s.has(unitKey(unit))}
  function ufHost(scope){return document.querySelector(`[data-uf="${scope}"]`)}
  function ufSync(scope,unitList){
    const st=ufState(scope),map=new Map();
    for(const u of unitList){const t=normalizeUnit(u),k=t?keyName(t):"",e=map.get(k);if(e)e.n++;else map.set(k,{key:k,label:t||UF_EMPTY,n:1})}
    st.units=[...map.values()].sort((a,b)=>(a.key===""?1:0)-(b.key===""?1:0)||a.label.localeCompare(b.label,"vi",{numeric:true}));
    if(st.sel){const keep=new Set(st.units.filter(x=>st.sel.has(x.key)).map(x=>x.key));st.sel=keep.size&&keep.size<st.units.length?keep:null}
    ufButton(scope);
  }
  function ufSummary(scope){
    const st=ufState(scope);
    if(!st.units.length)return "Chưa có dữ liệu";
    if(!st.sel)return "Tất cả đơn vị";
    if(st.sel.size===1)return st.units.find(x=>st.sel.has(x.key))?.label||"1 đơn vị";
    return `${st.sel.size}/${st.units.length} đơn vị`;
  }
  function ufButton(scope){
    const h=ufHost(scope);if(!h)return;const st=ufState(scope),b=h.querySelector(".uf-btn");if(!b)return;
    b.querySelector(".uf-text").textContent=ufSummary(scope);
    b.classList.toggle("active",!!st.sel);b.disabled=!st.units.length;
    b.title=st.sel?"Đang lọc theo đơn vị. Bấm để thay đổi.":"Lọc theo đơn vị";
  }
  function ufRenderList(scope){
    const h=ufHost(scope),st=ufState(scope),list=h.querySelector(".uf-list"),all=h.querySelector(".uf-all input"),allLab=h.querySelector(".uf-all .uf-lab");
    const q=keyName(st.q),vis=st.units.filter(x=>!q||keyName(x.label).includes(q));
    list.innerHTML=vis.length?vis.map(x=>`<label class="uf-row"><input type="checkbox" data-k="${esc(x.key)}" ${st.draft.has(x.key)?"checked":""}><span class="uf-lab">${esc(x.label)}</span><span class="uf-n">${x.n}</span></label>`).join(""):'<div class="uf-empty">Không có đơn vị nào khớp.</div>';
    allLab.textContent=q?"(Chọn tất cả kết quả tìm)":"(Chọn tất cả)";
    ufRefreshAll(scope,vis);
  }
  function ufRefreshAll(scope,vis){
    const h=ufHost(scope),st=ufState(scope),all=h.querySelector(".uf-all input");
    vis=vis||st.units.filter(x=>!st.q||keyName(x.label).includes(keyName(st.q)));
    const n=vis.filter(x=>st.draft.has(x.key)).length;
    all.checked=vis.length>0&&n===vis.length;all.indeterminate=n>0&&n<vis.length;all.disabled=!vis.length;
    h.querySelector("[data-uf-ok]").disabled=st.draft.size===0;
  }
  function ufClose(scope){const h=ufHost(scope);if(!h)return;const st=ufState(scope);st.open=false;h.querySelector(".uf-pop").hidden=true;h.querySelector(".uf-btn").setAttribute("aria-expanded","false")}
  function ufOpen(scope){
    for(const k of Object.keys(UF))if(k!==scope&&UF[k].open)ufClose(k);
    const h=ufHost(scope),st=ufState(scope);
    st.open=true;st.q="";st.prev=null;st.draft=new Set(st.sel||st.units.map(x=>x.key));
    const pop=h.querySelector(".uf-pop");pop.hidden=false;h.querySelector(".uf-btn").setAttribute("aria-expanded","true");
    h.querySelector(".uf-search").value="";ufRenderList(scope);
    setTimeout(()=>h.querySelector(".uf-search").focus(),20);
  }
  function ufApply(scope,sel){
    const st=ufState(scope);st.sel=sel&&sel.size&&sel.size<st.units.length?sel:null;
    ufClose(scope);ufButton(scope);UF_APPLY[scope]();
  }
  function initUnitFilters(){
    $$("[data-uf]").forEach(h=>{
      const scope=h.dataset.uf;
      h.innerHTML=`<span class="uf-cap">Đơn vị (ĐV)</span><button type="button" class="uf-btn" aria-haspopup="true" aria-expanded="false">${ic("filter")}<span class="uf-text">Tất cả đơn vị</span></button>
        <div class="uf-pop" hidden><input class="uf-search" type="search" placeholder="Tìm đơn vị..." autocomplete="off"><div class="uf-box"><label class="uf-row uf-all"><input type="checkbox"><span class="uf-lab">(Chọn tất cả)</span></label><div class="uf-list"></div></div>
        <div class="uf-foot"><button type="button" class="btn secondary sm" data-uf-clear>Bỏ lọc</button><button type="button" class="btn secondary sm" data-uf-cancel>Hủy</button><button type="button" class="btn primary sm" data-uf-ok>Đồng ý</button></div></div>`;
      const st=ufState(scope);
      h.querySelector(".uf-btn").addEventListener("click",()=>st.open?ufClose(scope):ufOpen(scope));
      h.querySelector(".uf-search").addEventListener("input",e=>{
        // Giống Excel: gõ từ khóa thì chỉ các đơn vị khớp được tích chọn; xóa từ khóa thì trở lại lựa chọn trước đó.
        const had=!!keyName(st.q);st.q=e.target.value;const has=!!keyName(st.q);
        if(!had&&has)st.prev=new Set(st.draft);
        if(has){const q=keyName(st.q);st.draft=new Set(st.units.filter(x=>keyName(x.label).includes(q)).map(x=>x.key))}
        else if(had&&st.prev){st.draft=st.prev;st.prev=null}
        ufRenderList(scope);
      });
      h.querySelector(".uf-search").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();if(st.draft.size)ufApply(scope,new Set(st.draft))}});
      h.querySelector(".uf-all input").addEventListener("change",e=>{
        const q=keyName(st.q),vis=st.units.filter(x=>!q||keyName(x.label).includes(q));
        for(const x of vis){if(e.target.checked)st.draft.add(x.key);else st.draft.delete(x.key)}
        ufRenderList(scope);
      });
      h.querySelector(".uf-list").addEventListener("change",e=>{
        const cb=e.target.closest("input[data-k]");if(!cb)return;
        if(cb.checked)st.draft.add(cb.dataset.k);else st.draft.delete(cb.dataset.k);
        ufRefreshAll(scope);
      });
      h.querySelector("[data-uf-ok]").addEventListener("click",()=>ufApply(scope,new Set(st.draft)));
      h.querySelector("[data-uf-clear]").addEventListener("click",()=>ufApply(scope,null));
      h.querySelector("[data-uf-cancel]").addEventListener("click",()=>ufClose(scope));
    });
    document.addEventListener("click",e=>{for(const k of Object.keys(UF))if(UF[k].open&&!ufHost(k).contains(e.target))ufClose(k)});
    document.addEventListener("keydown",e=>{if(e.key==="Escape")for(const k of Object.keys(UF))if(UF[k].open){ufClose(k);e.stopPropagation()}},true);
  }
  function ufDescribe(scope){
    const st=ufState(scope);if(!st.sel)return "";
    return st.units.filter(x=>st.sel.has(x.key)).map(x=>x.label).join(", ");
  }

  /* ---------- Bang du lieu ---------- */
  const cell=x=>(x&&typeof x==="object"&&"h"in x)?x.h:esc(x);
  const badType=t=>`<span class="badge ${t==="SQ"?"b-sq":"b-cn"}">${typeLabel(t)}</span>`;
  const bad=t=>`<span class="bad">${t}</span>`;
  const NA={h:'<span class="zero">_</span>'};
  const taxNeg=n=>n<0?{h:`<b class="negtax">${money(n)}</b>`}:money(n);
  const orNA=(v,f)=>v===null||v===undefined?NA:f(v);
  const TH=(t,sub="")=>`<span class="th-t">${t}</span>${sub?`<span class="th-s">${sub}</span>`:""}`;
  const SAL_H=TH("Lương, phụ cấp","Lương cấp bậc + phụ cấp");
  const BONUS_H=TH("Thưởng","Nếu có");
  const INC_H=TH("Tổng thu nhập","Chịu thuế");
  const INS_H=TH("BHXH, BHYT","Tổng hai khoản");
  const NPT_H=TH("NPT","Người phụ thuộc");
  function calculateProgressive(amount,cfg){
    let tax=0,lower=0,marginal=0;
    const value=Math.max(0,Number(amount)||0);
    for(const b of cfg.brackets){
      const upper=b.limit===null?Infinity:Number(b.limit);
      if(value>lower){const slice=Math.max(0,Math.min(value,upper)-lower);tax+=slice*(Number(b.rate)||0)/100;marginal=Number(b.rate)||0;}
      if(value<=upper)break;
      lower=upper;
    }
    return {tax:Math.round(tax),rate:marginal};
  }
  function taxForPerson(p,cfg){
    const insurance=insTotal(p);
    const totalIncome=(!isNil(p.salary)&&!isNil(p.bonus))?
      (Number(p.salary)||0)+(Number(p.bonus)||0)+(Number(p.otherIncome)||0):null;
    if(isNil(totalIncome)||isNil(insurance)||isNil(p.dependents))return null;
    const otherIncome=Number(p.otherIncome)||0,otherDeduction=(p.otherDeduction===null||p.otherDeduction===undefined)?(Number(cfg.otherDeduction)||0):(Number(p.otherDeduction)||0);
    const personal=Number(cfg.self)||0,dependent=Math.max(0,Number(p.dependents)||0)*(Number(cfg.dependent)||0);
    const deductions=personal+dependent+insurance+otherDeduction;
    const taxable=totalIncome-deductions;
    if(taxable<0)return {totalIncome,salary:Number(p.salary)||0,bonus:Number(p.bonus)||0,otherIncome,
      deductions,personal,dependent,insurance,otherDeduction,taxable,negative:true,rate:null,
      taxTotal:null,reduction:null,actual:null,paid:null,remaining:null};
    const progressive=calculateProgressive(taxable,cfg);
    const reduction=Math.min(progressive.tax,Math.max(0,Number(p.taxReduction)||0));
    const actual=progressive.tax-reduction,paid=Math.max(0,Number(p.taxPaid)||0);
    return {totalIncome,salary:Number(p.salary)||0,bonus:Number(p.bonus)||0,otherIncome,
      deductions,personal,dependent,insurance,otherDeduction,taxable,rate:progressive.rate,
      taxTotal:progressive.tax,reduction,actual,paid,remaining:actual-paid};
  }
  const taxMoney=n=>money(n);
  function taxConfigBanner(){
    const c=taxConfig(),year=state.year;
    const brackets=c.brackets.map((b,i)=>`${i===0?"≤":">"}${money(b.limit===null?c.brackets[i-1]?.limit||0:b.limit)}: ${b.rate}%`).join(" · ");
    return `<div class="tax-config-banner"><div class="tax-config-info"><span class="tax-config-kicker">CẤU HÌNH ĐANG ÁP DỤNG</span><div class="tax-config-values"><span><small>Năm</small><b>${year}</b></span><span><small>Giảm trừ bản thân</small><b>${money(c.self)} đ</b></span><span><small>Giảm trừ người PT</small><b>${money(c.dependent)} đ</b></span><span class="tax-brackets"><small>Biểu thuế suất</small><b>${brackets}</b></span></div></div><button class="btn secondary" type="button" data-tax-config>${ic("sliders")} Thay đổi</button></div>`;
  }
  const TAX_SUBHEADS=["Tổng số","Lương, phụ cấp","Thưởng","Khác","Tổng số","Cho bản thân","Cho người phụ thuộc","BHXH,BHYT","Khác","Thu nhập tính thuế","Thuế suất (%)","Tổng số","Giảm thuế","Thực tế nộp","Tiền thuế đã nộp","Tiền thuế còn phải nộp"];
  /* 18 cột của mẫu biểu. k = các lớp CSS: g1/g2/g3 = ba nhóm màu, tot = số liệu mang tính tổng (in đậm), ctr = căn giữa, minor = cột ít dùng (thu nhỏ). */
  const TAXCOLS=[{k:"k-stt ctr"},{k:"k-name"},{k:"k-unit"},{k:"g1 tot"},{k:"g1"},{k:"g1"},{k:"g1 minor"},{k:"g2 tot"},{k:"g2"},{k:"g2"},{k:"g2"},{k:"g2 minor"},{k:"tot"},{k:"ctr k-rate"},{k:"g3 tot"},{k:"g3"},{k:"g3 tot"},{k:"minor"},{k:"tot"}];
  function taxTable(rows,totals){
    const top=`<tr><th rowspan="2" class="hn h-stt">STT</th><th rowspan="2" class="hn h-name">Họ và tên</th><th rowspan="2" class="hn h-unit">ĐV</th><th colspan="4" class="hg1 hgroup">Thu nhập chịu thuế</th><th colspan="5" class="hg2 hgroup">Các khoản giảm trừ</th><th rowspan="2" class="hn">Thu nhập tính thuế</th><th rowspan="2" class="hn">Thuế suất (%)</th><th colspan="3" class="hg3 hgroup">Số tiền phải nộp</th><th rowspan="2" class="hn">Tiền thuế đã nộp</th><th rowspan="2" class="hn">Tiền thuế còn phải nộp</th></tr><tr>${TAX_SUBHEADS.slice(0,4).map(x=>`<th class="hg1">${x}</th>`).join("")}${TAX_SUBHEADS.slice(4,9).map(x=>`<th class="hg2">${x}</th>`).join("")}<th class="hg3">Tổng số</th><th class="hg3">Giảm thuế</th><th class="hg3">Thực tế nộp</th></tr>`;
    const body=rows.map(r=>`<tr>${r.map((x,i)=>`<td class="${TAXCOLS[i].k}">${cell(x)}</td>`).join("")}</tr>`).join("");
    const foot=totals.map(t=>{let idx=0;return `<tr class="${t.cls}">${t.cells.map(x=>{const span=(x&&x.span)||1,c=span>1?"flabel":TAXCOLS[idx].k;idx+=span;return `<td class="${c}"${span>1?` colspan="${span}"`:""}>${cell(x)}</td>`}).join("")}</tr>`}).join("");
    const colgroup=`<colgroup>${TAXCOLS.map(()=>"<col>").join("")}</colgroup>`;
    return `<div class="tax-sticky"><div class="tax-scroll-top" aria-label="Cuộn ngang bảng"><div></div></div><div class="tax-head-wrap"><table class="data-table tbl-tax tbl-head">${colgroup}<thead>${top}</thead></table></div></div><div class="table-wrap tax-table-wrap"><table class="data-table tbl-tax tbl-body">${colgroup}<tbody>${foot}${body}</tbody></table></div>`;
  }
  function taxTotals(list,cfg,label,cls){
    const calc=list.map(p=>taxForPerson(p,cfg)).filter(Boolean);
    const sum=k=>calc.reduce((a,x)=>a+(Number(x[k])||0),0);
    const missing=list.length-calc.length;
    const name=`<b>${label}</b> · ${list.length} Đồng chí${missing?`<small class="miss">${missing} trường hợp thiếu dữ liệu, chưa tính thuế</small>`:""}`;
    return {cls,cells:[{h:name,span:2},{h:""},{h:taxMoney(sum("totalIncome"))},{h:taxMoney(sum("salary"))},{h:taxMoney(sum("bonus"))},{h:taxMoney(sum("otherIncome"))},{h:taxMoney(sum("deductions"))},{h:taxMoney(sum("personal"))},{h:taxMoney(sum("dependent"))},{h:taxMoney(sum("insurance"))},{h:taxMoney(sum("otherDeduction"))},{h:taxMoney(sum("taxable"))},{h:""},{h:taxMoney(sum("taxTotal"))},{h:taxMoney(sum("reduction"))},{h:taxMoney(sum("actual"))},{h:taxMoney(sum("paid"))},{h:taxMoney(sum("remaining"))}]};
  }
  function taxFoot(list,cfg){
    const sq=list.filter(x=>x.t==="SQ").map(x=>x.p),cn=list.filter(x=>x.t==="CN").map(x=>x.p),groups=[["CỘNG SQ",sq],["CỘNG CN",cn]].filter(x=>x[1].length);
    const rows=groups.map(g=>taxTotals(g[1],cfg,g[0],"sub"));
    if(groups.length>1)rows.unshift(taxTotals([...sq,...cn],cfg,"TỔNG CỘNG","grand"));
    else if(rows.length)rows[0].cls="grand";
    return rows;
  }
  function dataTable(cols,rows,cls="",top=[]){
    // Các dòng tổng (top) nằm ngay dưới tiêu đề, trước danh sách.
    const topHtml=top.map((r,ri)=>{let idx=0;return `<tr class="${r.cls||""}${ri===top.length-1?" tend":""}">${r.cells.map(x=>{const span=(x&&x.span)||1,c=span>1?"flabel":(cols[idx].c||"");idx+=span;return `<td class="${c}"${span>1?` colspan="${span}"`:""}>${cell(x)}</td>`}).join("")}</tr>`}).join("");
    return `<table class="data-table ${cls}"><colgroup>${cols.map(c=>`<col class="w${c.w}">`).join("")}</colgroup><thead><tr>${cols.map(c=>`<th class="${c.c||""}">${c.h}</th>`).join("")}</tr></thead><tbody>${topHtml}${rows.map(r=>`<tr>${r.map((x,i)=>`<td class="${cols[i].c||""}">${cell(x)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  }
  /* Tính tổng của một danh sách người (bỏ qua ô thiếu số liệu và báo số ô bị bỏ qua) */
  function sums(list){
    let sal=0,bon=0,inc=0,ins=0,npt=0,miss=0;
    for(const p of list){
      if(p.salary===null||p.salary===undefined)miss++;else sal+=p.salary;
      if(p.bonus===null||p.bonus===undefined)miss++;else bon+=p.bonus;
      if(p.salary===null||p.salary===undefined||p.bonus===null||p.bonus===undefined)miss++;else inc+=p.salary+p.bonus+(Number(p.otherIncome)||0);
      const t=insTotal(p);if(t===null)miss++;else ins+=t;
      if(p.dependents===null||p.dependents===undefined)miss++;else npt+=p.dependents;
    }
    return {n:list.length,sal,bon,inc,ins,npt,miss};
  }
  const sumLabel=(text,sm)=>({h:`<b>${text}</b> · ${sm.n} Đồng chí${sm.miss?`<small class="miss">${sm.miss} ô thiếu số liệu chưa được cộng</small>`:""}`,span:2});
  /* Hàng tổng cho bảng tiền: [nhãn, lương+phụ cấp, thưởng, tổng thu nhập, BHXH+BHYT, NPT, trống] */
  function moneyFootRow(text,sm,span,cls){
    const lab=sumLabel(text,sm);lab.span=span;
    return {cls,cells:[lab,{h:`<b>${money(sm.sal)}</b>`},{h:`<b>${money(sm.bon)}</b>`},{h:`<b>${money(sm.inc)}</b>`},{h:`<b>${money(sm.ins)}</b>`},{h:`<b>${sm.npt}</b>`},{h:""}]};
  }
  function moneyFoot(groups,span){
    // groups: [[tên, danh sách], ...]; nếu có từ hai nhóm trở lên thì thêm dòng tổng chung
    const live=groups.filter(g=>g[1].length);
    const rows=live.map(g=>moneyFootRow(`CỘNG ${g[0]}`,sums(g[1]),span,"sub"));
    if(live.length>1)rows.unshift(moneyFootRow("TỔNG CỘNG",sums(live.flatMap(g=>g[1])),span,"grand"));
    else if(rows.length)rows[0].cls="grand";
    return rows;
  }
  const actions=(attrs)=>`<div class="acts"><button class="act edit" data-act="edit" ${attrs} title="Sửa thông tin" aria-label="Sửa">${ic("edit")}</button><button class="act del" data-act="del" ${attrs} title="Xóa khỏi danh sách" aria-label="Xóa">${ic("trash")}</button></div>`;
  const nameCell=p=>({h:`<b class="pname">${esc(p.name)}</b>${p.edited?'<span class="tag-edit">Đã sửa</span>':""}`});
  const unitCell=p=>{const u=normalizeUnit(p.unit);return {h:u?`<span class="unit-txt">${esc(u)}</span>`:'<span class="zero">–</span>'}};
  const latestUnit=records=>{for(const r of [...records].sort((a,b)=>b.month-a.month)){const u=normalizeUnit(r.unit);if(u)return u}return ""};
  const isNil=x=>x===null||x===undefined;
  const incCell=p=>(isNil(p.salary)||isNil(p.bonus))?{h:bad("Thiếu số liệu")}:money((Number(p.salary)||0)+(Number(p.bonus)||0)+(Number(p.otherIncome)||0));
  const salCell=p=>isNil(p.salary)?{h:bad("Thiếu số liệu")}:money(p.salary);
  const bonusCell=p=>isNil(p.bonus)?{h:bad("Thiếu")}:(p.bonus?money(p.bonus):{h:'<span class="zero">–</span>'});
  const insTotal=p=>(p.bhxh===null||p.bhxh===undefined||p.bhyt===null||p.bhyt===undefined)?null:p.bhxh+p.bhyt;
  const insCell=p=>{const t=insTotal(p);return t===null?{h:bad("Thiếu số liệu")}:money(t)};
  const depCell=p=>p.dependents===null?{h:bad("Thiếu")}:p.dependents;

  const PREVIEW_COLS=[{h:TH("STT"),w:5,c:"ctr"},{h:TH("Họ và tên"),w:16,c:"name"},{h:TH("ĐV"),w:10,c:"unit"},{h:SAL_H,w:14,c:"num"},{h:BONUS_H,w:10,c:"num"},{h:INC_H,w:14,c:"num inc"},{h:INS_H,w:12,c:"num"},{h:NPT_H,w:9,c:"num"},{h:TH("Thao tác"),w:10,c:"ctr"}];
  const MONTHLY_COLS=[{h:TH("STT"),w:5,c:"ctr"},{h:TH("Thành phần"),w:8,c:"ctr"},{h:TH("Họ và tên"),w:15,c:"name"},{h:TH("ĐV"),w:10,c:"unit"},{h:SAL_H,w:13,c:"num"},{h:BONUS_H,w:9,c:"num"},{h:INC_H,w:13,c:"num inc"},{h:INS_H,w:11,c:"num"},{h:NPT_H,w:8,c:"num"},{h:TH("Thao tác"),w:8,c:"ctr"}];
  const ANNUAL_COLS=[{h:TH("STT"),w:6,c:"ctr"},{h:TH("Thành phần"),w:12,c:"ctr"},{h:TH("Họ và tên"),w:27,c:"name"},{h:TH("Các tháng có tên"),w:29},{h:TH("Số lượt"),w:12,c:"ctr"},{h:TH("Thao tác"),w:14,c:"ctr"}];

  function detectedInfo(){
    const ci=pending&&pending.cols&&pending.cols[previewType];if(!ci)return "";
    const q=c=>`“${esc(c.text)}”`;
    const bonus=ci.bonus.length?ci.bonus.map(q).join(" + ")+(ci.bonus.length>1?" (có nhiều cột Thưởng, ứng dụng cộng chung các cột này)":""):"bảng lương tháng này không có cột Thưởng nên tính bằng 0";
    return `<div class="notice detected"><b>${ic("info")}Các cột đã nhận diện trong trang tính ${CFG[previewType].sheet}</b><p><strong>Họ và tên</strong> = ${q(ci.name)}.<br><strong>Lương, phụ cấp</strong> = ${ci.salary.map(q).join(" + ")}.<br><strong>Thưởng</strong> = ${bonus}.<br><strong>BHXH</strong> = ${q(ci.bhxh)}; <strong>BHYT</strong> = ${q(ci.bhyt)}.<br><strong>Số người phụ thuộc</strong> = ${q(ci.dependents)}.<br><strong>Đơn vị (ĐV)</strong> = ${ci.unit?q(ci.unit):"không tìm thấy cột “Đơn vị” trong bảng lương nên chưa có thông tin đơn vị"}.<br><strong>Tổng thu nhập chịu thuế</strong> = Lương, phụ cấp + Thưởng + Khác.<br><span class="muted">Ứng dụng nhận diện từng khoản theo tên tiêu đề, không dựa vào vị trí cột trong Excel.</span></p></div>`;
  }
  function renderPreview(){
    if(!pending)return;
    const data=pending[previewType]||[];
    const issues=countIssues(data),dups=findDupes(data).length;
    $("#previewSummary").textContent=`${pending.SQ.length+pending.CN.length} Đồng chí trong danh sách · ${monthLabel(pending.month)}`;
    const rows=data.slice(0,500).map((p,i)=>[p.stt,nameCell(p),unitCell(p),salCell(p),bonusCell(p),incCell(p),insCell(p),depCell(p),{h:actions(`data-t="${previewType}" data-i="${i}"`)}]);
    $("#previewTables").innerHTML=`<div class="preview-tabs"><button class="preview-tab ${previewType==="SQ"?"active":""}" data-preview="SQ">${ic("star")}SQ (${pending.SQ.length})</button><button class="preview-tab ${previewType==="CN"?"active":""}" data-preview="CN">${ic("shield")}CN (${pending.CN.length})</button></div>${detectedInfo()}${issues||dups?`<div class="notice warning"><b>${ic("warn")}Có một số thông tin cần Đồng chí chú ý</b><p>${issues?`${issues} ô còn thiếu số liệu (đánh dấu đỏ trong bảng). `:""}${dups?`${dups} trường hợp trùng họ tên trong cùng danh sách. `:""}Đồng chí có thể bấm “Sửa” để nhập lại, hoặc kiểm tra lại file Excel gốc.</p></div>`:""}${data.length?`<div class="table-wrap">${dataTable(PREVIEW_COLS,rows,"tbl-money",moneyFoot(previewType==="SQ"?[["SQ",pending.SQ],["CN",pending.CN]]:[["CN",pending.CN],["SQ",pending.SQ]],3))}</div>`:'<div class="empty">Danh sách này đang trống.</div>'}${data.length>500?`<p class="muted">Danh sách có ${data.length} Đồng chí, đang hiển thị 500 Đồng chí đầu. Dữ liệu còn lại vẫn được lưu khi Đồng chí xác nhận.</p>`:""}`;
    $$("[data-preview]").forEach(b=>b.addEventListener("click",()=>{previewType=b.dataset.preview;renderPreview()}));
  }
  async function onPreviewClick(e){
    const b=e.target.closest("[data-act]");if(!b||!pending)return;
    const t=b.dataset.t,i=Number(b.dataset.i),list=pending[t],p=list[i];if(!p)return;
    if(b.dataset.act==="edit"){
      if(await openMsgEdit(p)){renderPreview();toast("Đã lưu thay đổi.")}
    }else{
      const yes=await ask({type:"danger",title:"Xóa Đồng chí này khỏi danh sách?",text:`Đồng chí sắp xóa “${p.name}” (${typeLabel(t)}) khỏi danh sách đang kiểm tra. Đồng chí này sẽ không được lưu vào ${monthLabel(pending.month)}.`,ok:"Xóa",cancel:"Giữ lại"});
      if(!yes)return;
      list.splice(i,1);renderPreview();
      if(!pending.SQ.length&&!pending.CN.length)$("#saveImport").disabled=true;
      toast(`Đã xóa “${p.name}” khỏi danh sách.`);
    }
  }
  async function saveImport(){
    if(!pending)return;
    if(!pending.SQ.length&&!pending.CN.length){notify("warn","Danh sách đang trống","Không còn ai trong danh sách để lưu. Hãy chọn lại file bảng lương.");return}
    const k=String(pending.month),prev=activeMonths()[k];
    if(prev){
      const go=await ask({type:"warn",title:`${monthLabel(k)} đã có dữ liệu`,text:`Tháng này đang có dữ liệu từ file “${prev.fileName}”. Nếu tiếp tục, dữ liệu cũ sẽ được thay bằng dữ liệu mới.`,ok:"Thay bằng dữ liệu mới",cancel:"Không thay"});
      if(!go)return;
    }
    const data=pending;activeMonths()[k]=data;
    try{await persist()}catch(_){
      if(prev)activeMonths()[k]=prev;else delete activeMonths()[k];
      notify("error","Chưa lưu được dữ liệu","Máy không cho phép lưu thêm dữ liệu (có thể bộ nhớ của trình duyệt đã đầy hoặc đang chặn lưu trữ). Hãy tải bản sao lưu, giải phóng bộ nhớ rồi thử lại.","Đóng");return;
    }
    pending=null;$("#saveImport").disabled=true;uploadMode=false;
    await renderAll();
    const total=data.SQ.length+data.CN.length;
    const view=await ask({type:"success",title:"Nhập dữ liệu thành công!",text:`${monthLabel(k)}: đã lưu ${data.SQ.length} Đồng chí thuộc SQ và ${data.CN.length} Đồng chí thuộc CN (tổng ${total} Đồng chí).`,ok:"Xem trong Dữ liệu theo tháng",cancel:"Ở lại trang này"});
    if(view){viewMonth=k;$("#typeFilter").value="ALL";$("#monthlySearch").value="";showView("monthly")}
  }

  /* ---------- Chon thang (the thang) ---------- */
  function monthGridHtml(sel,mode){
    const changeHtml=(k,b)=>{
      if(Number(k)===1)return "";
      const prev=activeMonths()[String(Number(k)-1)];
      const heading=`<span class="mc-compare-title">So với tháng trước</span>`;
      if(!prev)return `${heading}<span class="mc-change mc-change-na">Chưa có dữ liệu tháng trước để đối chiếu</span>`;
      const changes=[];
      let anyChange=false;
      ["SQ","CN"].forEach(t=>{
        // Đối chiếu đa tập họ tên đã chuẩn hóa để phát hiện người đi/người mới,
        // kể cả khi tổng quân số của hai tháng bằng nhau.
        const oldList=prev[t]||[],newList=b[t]||[],used=new Set();
        const keyOf=p=>keyName(p?.name||"");
        let left=0;
        oldList.forEach(person=>{
          const match=newList.findIndex((candidate,j)=>!used.has(j)&&keyOf(candidate)===keyOf(person));
          if(match>=0)used.add(match);else left++;
        });
        const arrived=newList.length-used.size;
        if(left||arrived)anyChange=true;
        changes.push(`<span class="mc-change"><b>${t}:</b> <i class="mc-up">+${arrived}</i>, <i class="mc-down">-${left}</i></span>`);
      });
      if(!anyChange)return heading+`<span class="mc-change mc-same">Không có thay đổi</span>`;
      return heading+changes.join("");
    };
    return MONTHS.map((name,i)=>{
      const k=String(i+1),b=activeMonths()[k],on=sel===k;
      const inc=b?sums([...b.SQ,...b.CN]).inc:0;
      const taxTotal=b&&mode==="view"?[...b.SQ,...b.CN].reduce((sum,p)=>{const x=taxForPerson(p,taxConfig());return sum+(x?(x.actual||0):0)},0):0;
      const valueLabel=mode==="view"?"Tổng Thuế TNCN:":"Tổng TNCT:";
      const value=mode==="view"?money(taxTotal):money(inc);
      const idle=mode==="import"?"Chưa có bảng lương":"Chưa có dữ liệu";
      return `<button type="button" class="mcard m${i+1} ${b?"done":"idle"} ${on?"sel":""}" data-m="${k}" aria-pressed="${on}"><span class="mc-top"><span class="mc-num">${String(i+1).padStart(2,"0")}</span><span class="mc-state">${ic(b?"check-circle":"upload")}</span></span><b class="mc-name">${name}</b>${b?`<span class="mc-info">${b.SQ.length} SQ · ${b.CN.length} CN</span>${changeHtml(k,b)}<span class="mc-sum"><small>${valueLabel}</small> ${value} đồng</span>`:`<span class="mc-info">${idle}</span><span class="mc-sum mc-add"><small>${valueLabel}</small> —</span><span class="mc-empty-action">${ic("plus")}${mode==="import"?"Bấm để nhập":"Chưa nhập"}</span>`}</button>`;
    }).join("");
  }
  function headHtml(k,mode){
    const b=activeMonths()[k],when=b&&b.importedAt?new Date(b.importedAt).toLocaleTimeString("vi-VN",{hour12:false})+" "+new Date(b.importedAt).toLocaleDateString("vi-VN"):"";
    const status=b?`Đã nhập dữ liệu để tính thuế từ bảng lương từ file “${esc(b.fileName)}”${when?` · ${esc(when)}`:""}`:"Chưa có dữ liệu";
    let btn="";
    if(b&&mode==="import")btn=uploadMode?`<button class="btn light sm" data-act="view">${ic("table")}Xem dữ liệu đã lưu</button>`:`<button class="btn light sm" data-act="reupload">${ic("upload")}Nhập lại (thay thế)</button>`;
    if(b&&mode==="view")btn=`<button class="btn light sm" data-act="reupload">${ic("upload")}Nhập lại (thay thế)</button>`;
    if(b&&mode==="import")btn+=`<button class="btn light sm" data-act="monthly">${ic("table")}Xem Thuế TNCN tháng</button>`;
    return `<div class="dh-num">${String(k).padStart(2,"0")}</div><div class="dh-text"><h3>${monthLabel(k)} · Năm ${state.year}</h3><p>${status}</p></div><div class="dh-actions">${btn}</div>`;
  }
  function resetUploadUI(){
    pending=null;$("#saveImport").disabled=true;setStep(2);
    $("#fileMessage").textContent="Chưa chọn file.";$("#previewSummary").textContent="Vui lòng chọn bảng lương để bắt đầu.";
    $("#previewTables").innerHTML='<div class="empty">Chọn file Excel để xem danh sách.</div>';
  }
  function renderImport(){
    $("#importGrid").innerHTML=monthGridHtml(importMonth,"import");
    const k=importMonth,has=k&&activeMonths()[k];
    $("#importHint").hidden=!!k;$("#importDetail").hidden=!k;
    if(!k)return;
    if(!has)uploadMode=true;
    $("#importHead").innerHTML=headHtml(k,"import");
    const up=$("#importUpload"),wasHidden=up.hidden;
    up.hidden=!uploadMode;$("#importSaved").hidden=uploadMode||!has;
    if(uploadMode){
      $("#uploadTitle").textContent=`Tải bảng lương ${monthLabel(k)}`;
      $("#uploadNote").textContent=has?"Tháng này đã có dữ liệu. Nếu Đồng chí xác nhận nhập, dữ liệu cũ sẽ được thay bằng dữ liệu của file mới.":"Chọn file Excel (.xlsx hoặc .xls) của bảng lương. Ứng dụng sẽ tự lấy các thông tin cần thiết để Đồng chí kiểm tra trước khi lưu.";
      if(wasHidden&&!pending)resetUploadUI();
    }else renderImportList();
  }
  async function selectImportMonth(k,forceUpload){
    if(k!==importMonth){
      if(pending){
        const go=await ask({type:"warn",title:"Bỏ danh sách đang kiểm tra?",text:"Danh sách của file vừa chọn chưa được lưu. Nếu chuyển sang tháng khác, danh sách này sẽ bị bỏ.",ok:"Chuyển tháng",cancel:"Ở lại"});
        if(!go)return false;
      }
      importMonth=k;pending=null;uploadMode=!activeMonths()[k];$("#importUpload").hidden=true;$("#importType").value="ALL";$("#importSearch").value="";
    }
    if(forceUpload&&activeMonths()[k]&&!uploadMode){uploadMode=true;$("#importUpload").hidden=true}
    renderImport();
    document.querySelector("#importDetail").scrollIntoView({behavior:"smooth",block:"start"});
    return true;
  }
  async function onImportHead(e){
    const b=e.target.closest("[data-act]");if(!b)return;
    if(b.dataset.act==="monthly"){viewMonth=importMonth;showView("monthly");return}
    if(b.dataset.act==="reupload"){uploadMode=true;$("#importUpload").hidden=true;renderImport()}
    else if(b.dataset.act==="view"){
      if(pending){const go=await ask({type:"warn",title:"Bỏ danh sách đang kiểm tra?",text:"Danh sách của file vừa chọn chưa được lưu và sẽ bị bỏ nếu quay lại dữ liệu đã lưu.",ok:"Bỏ và quay lại",cancel:"Ở lại"});if(!go)return}
      pending=null;uploadMode=false;renderImport();
    }
  }
  async function goImport(k,reupload){
    const ok=await selectImportMonth(k,reupload);
    if(ok!==false)showView("import");
  }
  function selectViewMonth(k){
    viewMonth=k;renderMonthlyPage();
    document.querySelector("#monthlyDetail").scrollIntoView({behavior:"smooth",block:"start"});
  }
  function renderMonthlyPage(){
    $("#monthlyGrid").innerHTML=monthGridHtml(viewMonth,"view");
    const k=viewMonth,has=k&&activeMonths()[k];
    $("#monthlyHint").hidden=!!k;$("#monthlyDetail").hidden=!k;
    if(!k)return;
    $("#monthlyHead").innerHTML=headHtml(k,"view");
    $("#monthlyCaptionText").textContent=`Danh sách thuế TNCN tháng ${String(k).padStart(2,"0")}`;
    $("#monthlyData").hidden=!has;$("#monthlyEmpty").hidden=!!has;
    if(has){
      $("#monthlyConfig").innerHTML=taxConfigBanner();
      renderMonthly();
    }else $("#monthlyEmptyTitle").textContent=`${monthLabel(k)} chưa có dữ liệu`;
  }

  /* ---------- Sua / xoa tung muc ---------- */
  function editBody(p,onlyName){
    return `<div class="edit-grid"><label class="full">Họ và tên<input id="efName" type="text" maxlength="120" autocomplete="off"></label>${onlyName?"":`<label class="full">Đơn vị (ĐV)<input id="efUnit" type="text" maxlength="120" autocomplete="off" placeholder="Ví dụ: Đại đội 1"></label><label>Lương, phụ cấp (đồng)<input id="efSal" type="number" min="0" step="any"></label><label>Thưởng (đồng)<input id="efBonus" type="number" min="0" step="any" placeholder="Để trống nếu không có"></label><label>Thu nhập khác (đồng)<input id="efOtherIncome" type="number" min="0" step="any" value="0"></label><div class="full edit-total"><span>Tổng thu nhập chịu thuế</span><b id="efTotal">0</b><span>đồng</span></div><label>Số người phụ thuộc<input id="efDep" type="number" min="0" step="1"></label><label>BHXH, BHYT (đồng)<input id="efIns" type="number" min="0" step="any" placeholder="Tổng của hai khoản"></label><label>Giảm trừ khác (đồng)<input id="efOtherDeduction" type="number" min="0" step="any" value="0"></label><label>Giảm thuế (đồng)<input id="efTaxReduction" type="number" min="0" step="any" value="0"></label><label>Tiền thuế đã nộp (đồng)<input id="efTaxPaid" type="number" min="0" step="any" value="0"></label>`}</div>`;
  }
  function updEditTotal(){
    const t=$("#efTotal");if(!t)return;
    t.textContent=money((Number($("#efSal").value)||0)+(Number($("#efBonus").value)||0)+(Number($("#efOtherIncome").value)||0));
  }
  function fillEdit(p,onlyName){
    $("#efName").value=p.name;
    if(onlyName)return;
    $("#efUnit").value=normalizeUnit(p.unit);
    const v=x=>x===null||x===undefined?"":String(x);
    $("#efSal").value=v(p.salary);$("#efBonus").value=p.bonus?v(p.bonus):"";$("#efOtherIncome").value=v(p.otherIncome||0);$("#efDep").value=v(p.dependents);$("#efIns").value=v(insTotal(p));
    $("#efOtherDeduction").value=v(p.otherDeduction??taxConfig().otherDeduction??0);$("#efTaxReduction").value=v(p.taxReduction||0);$("#efTaxPaid").value=v(p.taxPaid||0);
    updEditTotal();
  }
  function readEdit(onlyName){
    const name=normalizeName($("#efName").value);
    if(!name)return {error:"Vui lòng nhập họ và tên."};
    if(onlyName)return {values:{name}};
    const num=(id,label,int,optional)=>{
      const raw=$(id).value.trim();
      if(raw==="")return optional?{n:0}:{error:`Vui lòng nhập ${label}.`};
      const n=Number(raw);
      if(!Number.isFinite(n)||n<0)return {error:`${label[0].toUpperCase()+label.slice(1)} phải là số không âm.`};
      if(int&&!Number.isInteger(n))return {error:`${label[0].toUpperCase()+label.slice(1)} phải là số nguyên.`};
      return {n};
    };
    const sal=num("#efSal","lương, phụ cấp"),bon=num("#efBonus","thưởng",false,true),other=num("#efOtherIncome","thu nhập khác",false,true),dep=num("#efDep","số người phụ thuộc",true),ins=num("#efIns","tổng BHXH, BHYT"),otherDed=num("#efOtherDeduction","giảm trừ khác",false,true),reduction=num("#efTaxReduction","giảm thuế",false,true),paid=num("#efTaxPaid","tiền thuế đã nộp",false,true);
    for(const r of [sal,bon,other,dep,ins,otherDed,reduction,paid])if(r.error)return {error:r.error};
    return {values:{name,unit:normalizeUnit($("#efUnit").value),salary:sal.n,bonus:bon.n,otherIncome:other.n,taxableIncome:Math.round((sal.n+bon.n+other.n)*100)/100,dependents:dep.n,ins:ins.n,otherDeduction:otherDed.n,taxReduction:reduction.n,taxPaid:paid.n}};
  }
  async function onMonthlyClick(e){
    const b=e.target.closest("[data-act]");if(!b)return;
    const m=e.currentTarget.dataset.m,batch=activeMonths()[m],t=b.dataset.t,i=Number(b.dataset.i),p=batch&&batch[t]&&batch[t][i];if(!p)return;
    if(b.dataset.act==="edit"){
      const backup=JSON.parse(JSON.stringify(p));
      const ok=await openMsgEdit(p);
      if(!ok)return;
      try{await persist()}catch(_){Object.assign(p,backup);notify("error","Chưa lưu được thay đổi","Máy không cho phép lưu thêm dữ liệu. Thay đổi chưa được áp dụng.","Đóng");return}
      toast("Đã lưu thay đổi.");await renderAll();
    }else{
      const yes=await ask({type:"danger",title:"Xóa Đồng chí này khỏi tháng?",text:`Đồng chí sắp xóa “${p.name}” (${typeLabel(t)}) khỏi ${monthLabel(m)}. Thao tác này không thể hoàn tác.`,ok:"Xóa",cancel:"Giữ lại"});
      if(!yes)return;
      batch[t].splice(i,1);
      const emptied=!batch.SQ.length&&!batch.CN.length;if(emptied)delete activeMonths()[m];
      try{await persist()}catch(_){notify("error","Chưa lưu được thay đổi","Máy không cho phép lưu thêm dữ liệu. Vui lòng thử lại.","Đóng");await loadState();await renderAll();return}
      toast(emptied?`Đã xóa “${p.name}”. ${monthLabel(m)} không còn dữ liệu.`:`Đã xóa “${p.name}”.`);await renderAll();
    }
  }
  /* Hop thoai sua cho du lieu da luu: chi ghi vao p khi nguoi dung bam Luu */
  async function openMsgEdit(p){
    const ok=await openMsg({type:"edit",title:"Sửa thông tin",text:`${typeLabel(p.type)} · STT ${p.stt}`,ok:"Lưu thay đổi",cancel:"Hủy",body:editBody(p,false),validate:()=>readEdit(false).error||null,onOpen:()=>fillEdit(p,false)});
    if(!ok)return false;const r=readEdit(false);if(r.error)return false;
    const {ins,...rest}=r.values;Object.assign(p,rest);
    // Chỉ ghi lại BHXH/BHYT khi tổng thay đổi, để không làm mất số liệu gốc của từng khoản.
    if(insTotal(p)!==ins){p.bhxh=ins;p.bhyt=0}
    p.edited=true;return true;
  }

  /* ---------- Tong quan, danh sach thang, danh sach nam ---------- */
  function allPeople(){
    const map=new Map();
    for(const [m,b] of Object.entries(activeMonths()||{}))for(const type of ["SQ","CN"])for(const p of (b[type]||[])){
      const k=type+"|"+keyName(p.name);
      if(!map.has(k))map.set(k,{key:k,type,name:p.name,months:[],records:[]});
      const x=map.get(k);x.months.push(Number(m));x.records.push({...p,month:Number(m)});
    }
    return [...map.values()].map(x=>({...x,unit:latestUnit(x.records)})).sort((a,b)=>a.type.localeCompare(b.type)||a.name.localeCompare(b.name,"vi"));
  }
  async function renderAll(){
    const batches=Object.values(activeMonths()||{}),people=allPeople(),sq=people.filter(x=>x.type==="SQ").length,cn=people.filter(x=>x.type==="CN").length,nm=Object.keys(activeMonths()||{}).length;
    $("#countMonths").textContent=nm+"/12";$("#countSQ").textContent=sq;$("#countCN").textContent=cn;$("#countPeople").textContent=people.length;
    const importBtn=$("#homeImportBtn");if(importBtn){importBtn.innerHTML=(nm===0?"Nhập bảng lương đầu tiên":nm===12?"Xem danh sách bảng lương đã nhập":"Tiếp tục nhập bảng lương")+` ${ic("arrow")}`;}
    $("#progressLabel").textContent=nm+"/12 tháng";$("#progressBar").value=nm;
    $("#monthsProgress").innerHTML=MONTHS.map((m,i)=>{const b=activeMonths()[String(i+1)];return `<div class="month-card ${b?"done":""}"><b>${m}</b><span>${b?`${ic("check")}SQ ${b.SQ.length} · CN ${b.CN.length}`:"Chưa nhập"}</span></div>`}).join("");
    renderImport();renderMonthlyPage();renderAnnual();
  }
  function renderMonthly(){
    if(!viewMonth)return;
    renderMonthList($("#monthlyResults"),viewMonth,$("#typeFilter").value||"ALL",keyName($("#monthlySearch").value||""));
  }
  /* Độ rộng 18 cột tự khớp với nội dung: cột nào ít dùng (Khác, Tiền thuế đã nộp...) chỉ rộng vừa đủ chữ tiêu đề và số liệu.
     Đo bằng canvas một lần cho mỗi lần vẽ bảng; phần không gian dư (khi thanh bên ẩn) dồn cho cột Họ và tên. */
  const TAX_HMIN=[34,200,44,64,64,56,40,64,62,72,64,40,64,50,64,54,60,54,80];
  let measureCtx=null;
  function fitTaxTable(shell){
    const wrap=shell.querySelector(".tax-table-wrap"),body=shell.querySelector(".tbl-body"),tables=[...shell.querySelectorAll(".tbl-tax")];
    if(!body._w){
      const annual=shell.classList.contains("annual-tax-shell");
      const minWidths=annual?[36,165,44,82,82,68,54,82,84,92,80,54,82,58,82,62,72,66,92]:TAX_HMIN;
      measureCtx=measureCtx||document.createElement("canvas").getContext("2d");
      measureCtx.font=`800 12px ${getComputedStyle(body).fontFamily}`;
      const n=TAXCOLS.length,mx=new Array(n).fill(0);
      for(const tr of body.tBodies[0].rows){let idx=0;for(const td of tr.cells){const sp=td.colSpan||1;if(sp===1){const pn=td.querySelector(".pname");if(pn||!td.querySelector(".bad")){const w=measureCtx.measureText((pn||td).textContent.trim()).width;if(w>mx[idx])mx[idx]=w}}idx+=sp}}
      // Cột ĐV chỉ rộng vừa đủ chữ; phần chiều rộng đó được lấy từ cột Họ và tên (thu nhỏ phía bên phải) nên các cột số liệu không bị giãn.
      const unitW=Math.min(112,Math.max(minWidths[2],Math.ceil(mx[2]*0.9)+14));
      body._w=TAXCOLS.map((_,i)=>i===1?
        (annual?Math.min(185,Math.max(120,Math.ceil(mx[i])+42)):Math.max(128,Math.min(215,Math.max(150,Math.ceil(mx[i])+52))-unitW)):
        i===2?unitW:Math.max(minWidths[i],Math.ceil(mx[i])+10));
    }
    const w=body._w.slice(),sum=w.reduce((a,b)=>a+b,0),avail=wrap.clientWidth;
    if(avail>sum+1){
      const extra=avail-sum-1;
      if(shell.classList.contains("annual-tax-shell")){
        // Giữ cột Họ tên gọn; phân bổ phần chiều rộng dư cho các cột số liệu của bảng năm.
        const targets=[3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18];
        const each=Math.floor(extra/targets.length),remainder=extra%targets.length;
        targets.forEach((idx,i)=>w[idx]+=each+(i<remainder?1:0));
      }else w[1]+=extra;
    }
    const total=w.reduce((a,b)=>a+b,0);
    for(const t of tables){
      [...t.querySelectorAll("col")].forEach((c,i)=>{c.style.width=w[i]+"px"});
      t.style.width=t.style.minWidth=total+"px";t.style.setProperty("--w1",w[0]+"px");
    }
    return total;
  }
  /* Thanh cuộn ngang, tiêu đề ghim và thân bảng cuộn ngang đồng bộ với nhau (thân bảng là nơi cuộn thật). */
  function syncTaxScroll(host){
    const shell=host.querySelector(".tax-scroll-shell");if(!shell)return;
    const top=shell.querySelector(".tax-scroll-top"),track=top.firstElementChild,head=shell.querySelector(".tax-head-wrap"),wrap=shell.querySelector(".tax-table-wrap");
    const size=()=>{const total=fitTaxTable(shell);track.style.width=total+"px";top.hidden=total<=wrap.clientWidth+1};
    size();
    const sync=src=>{const x=src.scrollLeft;if(wrap.scrollLeft!==x)wrap.scrollLeft=x;if(head.scrollLeft!==x)head.scrollLeft=x;if(top.scrollLeft!==x)top.scrollLeft=x};
    top.onscroll=()=>sync(top);wrap.onscroll=()=>sync(wrap);
    head.onwheel=e=>{if(Math.abs(e.deltaX)>Math.abs(e.deltaY)){wrap.scrollLeft+=e.deltaX;e.preventDefault()}};
    if(window.ResizeObserver){if(shell._ro)shell._ro.disconnect();let lastW=wrap.clientWidth;shell._ro=new ResizeObserver(()=>{if(wrap.clientWidth!==lastW){lastW=wrap.clientWidth;size()}});shell._ro.observe(wrap)}
  }
  /* ---------- Thanh bên: tự ẩn / ghim ---------- */
  function setSidebarAuto(auto){
    document.body.classList.toggle("sb-auto",auto);document.body.classList.remove("sb-open");
    try{localStorage.setItem("tncn_sidebar",auto?"auto":"pin")}catch(_){}
  }
  /* Chân trang dùng chung (màn hình chào + toàn bộ ứng dụng) và đồng hồ ở màn hình chào */
  const APP_FOOTER_TEXT="Quản lý Thuế TNCN e5 - v1.0.0";
  function initFooterAndClock(){
    $$("[data-app-footer]").forEach(e=>{e.textContent=APP_FOOTER_TEXT});
    const clock=$("#welcomeClock"),p2=n=>String(n).padStart(2,"0");
    const tick=()=>{const d=new Date();clock.textContent=`${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())} · ngày ${p2(d.getDate())} tháng ${p2(d.getMonth()+1)} năm ${d.getFullYear()}`};
    tick();setInterval(()=>{if(!$("#welcomeScreen").hidden)tick()},1000);
  }
  function initTopbar(){
    const tb=$(".topbar"),setH=()=>document.documentElement.style.setProperty("--topbar-h",tb.offsetHeight+"px");
    setH();window.addEventListener("resize",setH);
    let on=false;window.addEventListener("scroll",()=>{const v=window.scrollY>4;if(v!==on){on=v;tb.classList.toggle("stuck",v)}},{passive:true});
  }
  function initSidebar(){
    let auto=true;try{auto=localStorage.getItem("tncn_sidebar")!=="pin"}catch(_){}
    setSidebarAuto(auto);
    $("#sbPin").addEventListener("click",()=>setSidebarAuto(!document.body.classList.contains("sb-auto")));
    $("#sbEdge").addEventListener("click",()=>document.body.classList.toggle("sb-open"));
    document.addEventListener("click",e=>{if(document.body.classList.contains("sb-open")&&!e.target.closest(".sidebar,.sb-edge"))document.body.classList.remove("sb-open")});
    $$(".nav,.nav-sub").forEach(b=>b.addEventListener("click",()=>{document.body.classList.remove("sb-open");if(document.activeElement)document.activeElement.blur()}));
  }
  /* Danh sách "các yếu tố tính Thuế TNCN từ bảng lương" (trang Nhập dữ liệu lương): chỉ gồm số liệu lấy từ bảng lương
     (lương, phụ cấp, thưởng, BHXH + BHYT, người phụ thuộc). Thuế chỉ được tính ở trang "Thuế TNCN theo tháng". */
  function renderImportList(){
    const host=$("#importSavedList"),m=importMonth;if(!m)return;
    host.dataset.m=m;const batch=activeMonths()[m];
    if(!batch){host.innerHTML=`<div class="empty">${monthLabel(m)} chưa có dữ liệu.</div>`;return}
    const type=$("#importType").value||"ALL",q=keyName($("#importSearch").value||"");
    ufSync("import",["SQ","CN"].flatMap(t=>(batch[t]||[]).map(p=>p.unit)));const list=["SQ","CN"].filter(t=>type==="ALL"||type===t).flatMap(t=>(batch[t]||[]).map((p,i)=>({p,t,i}))).filter(x=>keyName(x.p.name).includes(q)&&ufPass("import",x.p.unit));
    const legacy=batch.legacy?`<div class="notice warning"><b>${ic("warn")}Tháng này được nhập từ phiên bản cũ</b><p>Hãy kiểm tra lại dữ liệu lương, phụ cấp và thưởng trước khi sử dụng kết quả tính thuế.</p></div>`:"";
    const rows=list.map(({p,t,i})=>[p.stt,{h:badType(t)},nameCell(p),unitCell(p),salCell(p),bonusCell(p),incCell(p),insCell(p),depCell(p),{h:actions(`data-t="${t}" data-i="${i}"`)}]);
    host.innerHTML=legacy+(list.length?dataTable(MONTHLY_COLS,rows,"tbl-money",moneyFoot([["SQ",list.filter(x=>x.t==="SQ").map(x=>x.p)],["CN",list.filter(x=>x.t==="CN").map(x=>x.p)]],4)):'<div class="empty">Không có Đồng chí nào phù hợp với tìm kiếm.</div>');
  }
  function renderMonthList(host,m,type,q){
    host.dataset.m=m;const batch=activeMonths()[m];
    if(!batch){host.innerHTML=`<div class="empty">${monthLabel(m)} chưa có dữ liệu.</div>`;return}
    const cfg=taxConfig();
    ufSync("monthly",["SQ","CN"].flatMap(t=>(batch[t]||[]).map(p=>p.unit)));const list=["SQ","CN"].filter(t=>type==="ALL"||type===t).flatMap(t=>(batch[t]||[]).map((p,i)=>({p,t,i}))).filter(x=>keyName(x.p.name).includes(q)&&ufPass("monthly",x.p.unit));
    const rows=list.map(({p,t},i)=>{
      const x=taxForPerson(p,cfg);
      const personName={h:`<span class="tax-person-type ${t==="SQ"?"sq":"cn"}">${typeLabel(t)}</span><b class="pname">${esc(p.name)}</b>`},unitC=unitCell(p);
      if(!x)return [i+1,personName,unitC,bad("Thiếu số liệu"),salCell(p),bonusCell(p),taxMoney(Number(p.otherIncome)||0),bad("Thiếu số liệu"),taxMoney(cfg.self),bad("Thiếu"),insCell(p),taxMoney(Number(p.otherDeduction)||0),bad("Chưa tính"),"–",bad("Chưa tính"),taxMoney(Number(p.taxReduction)||0),bad("Chưa tính"),taxMoney(Number(p.taxPaid)||0),bad("Chưa tính")];
      return [i+1,personName,unitC,taxMoney(x.totalIncome),taxMoney(x.salary),taxMoney(x.bonus),taxMoney(x.otherIncome),taxMoney(x.deductions),taxMoney(x.personal),taxMoney(x.dependent),taxMoney(x.insurance),taxMoney(x.otherDeduction),taxNeg(x.taxable),orNA(x.rate,v=>`${v}%`),orNA(x.taxTotal,taxMoney),orNA(x.reduction,taxMoney),orNA(x.actual,taxMoney),orNA(x.paid,taxMoney),orNA(x.remaining,v=>({h:`<b class="${v<0?"overpaid":""}">${taxMoney(v)}</b>`}))];
    });
    const legacy=batch.legacy?`<div class="notice warning"><b>${ic("warn")}Tháng này được nhập từ phiên bản cũ</b><p>Hãy kiểm tra lại dữ liệu lương, phụ cấp và thưởng trước khi sử dụng kết quả tính thuế.</p></div>`:"";
    host.innerHTML=legacy+(list.length?`<div class="tax-scroll-shell">${taxTable(rows,taxFoot(list,cfg))}</div>`:'<div class="empty">Không có Đồng chí nào phù hợp với tìm kiếm.</div>');
    syncTaxScroll(host);

  }
  function annualFoot(list){
    const row=(text,l,cls)=>({cls,cells:[{h:`<b>${text}</b> · ${l.length} Đồng chí`,span:3},{h:""},{h:`<b>${l.reduce((n,p)=>n+p.records.length,0)}</b>`},{h:""}]});
    const g=[["SQ",list.filter(p=>p.type==="SQ")],["CN",list.filter(p=>p.type==="CN")]].filter(x=>x[1].length);
    const rows=g.map(x=>row(`CỘNG ${x[0]}`,x[1],"sub"));
    if(g.length>1)rows.unshift(row("TỔNG CỘNG",list,"grand"));else if(rows.length)rows[0].cls="grand";
    return rows;
  }
  /* ---------- Tong hop quyet toan theo nam ---------- */
  function annualTaxForPerson(person,cfg){
    const records=[...person.records].sort((a,b)=>a.month-b.month);
    const missing=[];
    const incomeValue=r=>(!isNil(r.salary)&&!isNil(r.bonus))?
      (Number(r.salary)||0)+(Number(r.bonus)||0)+(Number(r.otherIncome)||0):null;
    for(const r of records){
      const absent=[];
      if(isNil(incomeValue(r)))absent.push("Tổng thu nhập chịu thuế");
      if(insTotal(r)===null)absent.push("BHXH, BHYT");
      if(isNil(r.dependents))absent.push("Người phụ thuộc");
      if(absent.length)missing.push({month:r.month,fields:absent});
    }
    const sum=(fn)=>records.reduce((n,r)=>n+(Number(fn(r))||0),0);
    const salary=sum(r=>r.salary),bonus=sum(r=>r.bonus),otherIncome=sum(r=>r.otherIncome);
    const totalIncome=sum(r=>incomeValue(r));
    const insurance=sum(r=>insTotal(r));
    const dependentMonths=sum(r=>r.dependents);
    // Giảm trừ bản thân chỉ áp dụng cho số tháng thực tế có dữ liệu quyết toán của cá nhân.
    const settlementMonthCount=new Set(records.map(r=>Number(r.month))).size;
    const personal=Number(cfg.self||0)*settlementMonthCount;
    const dependent=dependentMonths*Number(cfg.dependent||0);
    const otherDeduction=sum(r=>r.otherDeduction===null||r.otherDeduction===undefined?cfg.otherDeduction:r.otherDeduction);
    const deductions=personal+dependent+insurance+otherDeduction;
    const taxable=totalIncome-deductions;
    const taxPaid=sum(r=>r.taxPaid),taxReduction=sum(r=>r.taxReduction);
    if(missing.length)return {
      complete:false,missing,records:records.length,months:[...new Set(records.map(r=>r.month))].sort((a,b)=>a-b),
      totalIncome,salary,bonus,otherIncome,deductions,personal,dependent,insurance,otherDeduction,taxable:null,rate:null,
      taxTotal:null,reduction:taxReduction,actual:null,paid:taxPaid,remaining:null
    };
    if(taxable<0)return {complete:true,negative:true,records:records.length,months:[...new Set(records.map(r=>r.month))].sort((a,b)=>a-b),
      totalIncome,salary,bonus,otherIncome,deductions,personal,dependent,insurance,otherDeduction,taxable,
      rate:null,taxTotal:null,reduction:null,actual:null,paid:null,remaining:null};
    const annualCfg={...cfg,brackets:(cfg.brackets||[]).map(b=>({limit:b.limit===null?null:Number(b.limit)*12,rate:b.rate}))};
    const progressive=calculateProgressive(taxable,annualCfg);
    const reduction=Math.min(progressive.tax,Math.max(0,taxReduction));
    const actual=Math.max(0,progressive.tax-reduction);
    return {complete:true,records:records.length,months:[...new Set(records.map(r=>r.month))].sort((a,b)=>a-b),
      totalIncome,salary,bonus,otherIncome,deductions,personal,dependent,insurance,otherDeduction,taxable,
      rate:progressive.rate,taxTotal:progressive.tax,reduction,actual,paid:taxPaid,remaining:actual-taxPaid};
  }
  function annualTaxTotals(list,cfg,label,cls){
    const results=list.map(p=>annualTaxForPerson(p,cfg));
    const valid=results.filter(x=>x.complete),missing=results.length-valid.length;
    const sum=k=>valid.reduce((n,x)=>n+(Number(x[k])||0),0);
    const name=`<b>${label}</b> · ${list.length} Đồng chí${missing?`<small class="miss">${missing} trường hợp thiếu dữ liệu tháng, chưa tính thuế quyết toán</small>`:""}`;
    return {cls,cells:[
      {h:name,span:2},"",taxMoney(sum("totalIncome")),taxMoney(sum("salary")),taxMoney(sum("bonus")),taxMoney(sum("otherIncome")),
      taxMoney(sum("deductions")),taxMoney(sum("personal")),taxMoney(sum("dependent")),taxMoney(sum("insurance")),taxMoney(sum("otherDeduction")),
      taxMoney(sum("taxable")),"",taxMoney(sum("taxTotal")),taxMoney(sum("reduction")),taxMoney(sum("actual")),taxMoney(sum("paid")),taxMoney(sum("remaining"))
    ]};
  }
  function annualTaxFoot(list,cfg){
    const sq=list.filter(p=>p.type==="SQ"),cn=list.filter(p=>p.type==="CN");
    const rows=[];
    if(sq.length&&cn.length)rows.push(annualTaxTotals(list,cfg,"TỔNG CỘNG","grand"));
    if(sq.length)rows.push(annualTaxTotals(sq,cfg,"CỘNG SQ","sub"));
    if(cn.length)rows.push(annualTaxTotals(cn,cfg,"CỘNG CN","sub"));
    if(rows.length===1)rows[0].cls="grand";
    return rows;
  }
  function annualSortedPeople(list){
    const rank={SQ:0,CN:1};
    return [...list].sort((a,b)=>(rank[a.type]??9)-(rank[b.type]??9)||a.name.localeCompare(b.name,"vi"));
  }
  function renderAnnualTax(){
    const cfg=taxConfig(),type=$("#annualTaxType").value||"ALL",q=keyName($("#annualTaxSearch").value||"");
    const everyone=allPeople();ufSync("annualTax",everyone.map(p=>p.unit));const people=annualSortedPeople(everyone.filter(p=>(type==="ALL"||p.type===type)&&keyName(p.name).includes(q)&&ufPass("annualTax",p.unit)));
    $("#annualTaxConfig").innerHTML=taxConfigBanner();
    $("#annualTaxCaption").textContent=`Danh sách thuế TNCN quyết toán năm ${state.year} · ${people.length} Đồng chí`;
    if(!people.length){$("#annualTaxResults").innerHTML='<div class="empty">Chưa có dữ liệu lương để tổng hợp năm. Hãy nhập ít nhất một tháng trước.</div>';return}
    const rows=people.map((p,i)=>{
      const x=annualTaxForPerson(p,cfg);
      const personName={h:`<span class="tax-person-type ${p.type==="SQ"?"sq":"cn"}">${typeLabel(p.type)}</span><b class="pname">${esc(p.name)}</b>`},unitC=unitCell(p);
      if(!x.complete){
        const miss=`Thiếu dữ liệu tháng ${x.missing.map(v=>String(v.month).padStart(2,"0")).join(", ")}`;
        return [i+1,personName,unitC,bad(miss),bad(miss),bad(miss),bad(miss),bad(miss),bad(miss),bad(miss),bad(miss),bad(miss),bad("Chưa tính"),"–",bad("Chưa tính"),taxMoney(x.reduction),bad("Chưa tính"),taxMoney(x.paid),bad("Chưa tính")];
      }
      return [i+1,personName,unitC,taxMoney(x.totalIncome),taxMoney(x.salary),taxMoney(x.bonus),taxMoney(x.otherIncome),
        taxMoney(x.deductions),taxMoney(x.personal),taxMoney(x.dependent),taxMoney(x.insurance),taxMoney(x.otherDeduction),
        taxNeg(x.taxable),orNA(x.rate,v=>`${v}%`),orNA(x.taxTotal,taxMoney),orNA(x.reduction,taxMoney),orNA(x.actual,taxMoney),orNA(x.paid,taxMoney),
        orNA(x.remaining,v=>({h:`<b class="${v<0?"overpaid":""}">${taxMoney(v)}</b>`}))];
    });
    $("#annualTaxResults").innerHTML=`<div class="tax-scroll-shell annual-tax-shell">${taxTable(rows,annualTaxFoot(people,cfg))}</div>`;
    syncTaxScroll($("#annualTaxResults"));
  }
  const ANNUAL_PEOPLE_COLS=[
    {h:TH("STT"),w:5,c:"ctr"},
    {h:TH("Họ và tên"),w:20,c:"name"},
    {h:TH("ĐV"),w:12,c:"unit"},
    {h:TH("Thành phần"),w:9,c:"ctr"},
    {h:TH("Số tháng quyết toán"),w:10,c:"ctr"},
    {h:TH("Các tháng quyết toán"),w:44}
  ];
  function annualPeopleFiltered(){
    const type=$("#annualPeopleType").value||"ALL",q=keyName($("#annualPeopleSearch").value||"");
    const everyone=allPeople();ufSync("annualPeople",everyone.map(p=>p.unit));
    return annualSortedPeople(everyone.filter(p=>(type==="ALL"||p.type===type)&&keyName(p.name).includes(q)&&ufPass("annualPeople",p.unit)));
  }
  function renderAnnualPeople(){
    const people=annualPeopleFiltered();
    $("#annualPeopleCaption").textContent=`Danh sách NHL đã quyết toán năm ${state.year} · ${people.length} Đồng chí`;
    if(!people.length){$("#annualResults").innerHTML='<div class="empty">Chưa có Đồng chí nào xuất hiện trong dữ liệu lương của năm này.</div>';return}
    const rows=people.map((p,i)=>{
      const has=new Set(p.months.map(Number));
      // 12 ô cố định cho 12 tháng: tháng nào không có thì chừa ô trống, không dồn về bên trái.
      const slots=Array.from({length:12},(_,k)=>`<span class="chip${has.has(k+1)?"":" off"}">${String(k+1).padStart(2,"0")}</span>`).join("");
      return [i+1,nameCell(p),unitCell(p),{h:badType(p.type)},has.size,{h:`<span class="mslots">${slots}</span>`}];
    });
    $("#annualResults").innerHTML=dataTable(ANNUAL_PEOPLE_COLS,rows,"tbl-annual-people");
  }
  function renderAnnual(){
    const tax=annualMode==="tax";
    $("#annualTaxView").hidden=!tax;$("#annualPeopleView").hidden=tax;
    if($("#view-annual").classList.contains("active"))
      $("#pageTitle").textContent=tax?"Tổng thuế TNCN của năm":"Tổng số NHL trong năm";
    if(tax)renderAnnualTax();else renderAnnualPeople();
  }
  async function onAnnualClick(e){
    const b=e.target.closest("[data-act]");if(!b)return;
    const key=b.dataset.k,person=allPeople().find(p=>p.key===key);if(!person)return;
    const t=person.type,nMonths=new Set(person.months).size;
    const each=fn=>{for(const batch of Object.values(activeMonths()))for(const p of (batch[t]||[]))if(keyName(p.name)===keyName(person.name))fn(p)};
    if(b.dataset.act==="edit"){
      const ok=await openMsg({type:"edit",title:"Sửa họ và tên",text:`Họ tên mới sẽ được áp dụng cho tất cả ${nMonths} tháng có tên Đồng chí này (${typeLabel(t)}).`,ok:"Lưu thay đổi",cancel:"Hủy",body:editBody(person,true),
        validate:()=>{const r=readEdit(true);if(r.error)return r.error;const nk=t+"|"+keyName(r.values.name);if(nk!==key&&allPeople().some(x=>x.key===nk))return "Họ tên này đã có trong danh sách. Vui lòng nhập họ tên khác.";return null},onOpen:()=>fillEdit(person,true)});
      if(!ok)return;const name=readEdit(true).values.name;const backup=JSON.stringify(state);
      each(p=>{p.name=name;p.edited=true});
      try{await persist()}catch(_){state=JSON.parse(backup);notify("error","Chưa lưu được thay đổi","Máy không cho phép lưu thêm dữ liệu. Thay đổi chưa được áp dụng.","Đóng");return}
      toast("Đã đổi họ tên.");await renderAll();
    }else{
      const yes=await ask({type:"danger",title:"Xóa Đồng chí này khỏi cả năm?",text:`Đồng chí sắp xóa “${person.name}” (${typeLabel(t)}) khỏi tất cả ${nMonths} tháng đã nhập. Thao tác này không thể hoàn tác.`,ok:"Xóa khỏi cả năm",cancel:"Giữ lại"});
      if(!yes)return;
      const backup=JSON.stringify(state);
      for(const [m,batch] of Object.entries(activeMonths())){batch[t]=(batch[t]||[]).filter(p=>keyName(p.name)!==keyName(person.name));if(!batch.SQ.length&&!batch.CN.length)delete activeMonths()[m]}
      try{await persist()}catch(_){state=JSON.parse(backup);notify("error","Chưa lưu được thay đổi","Máy không cho phép lưu thêm dữ liệu. Vui lòng thử lại.","Đóng");return}
      toast(`Đã xóa “${person.name}” khỏi cả năm.`);await renderAll();
    }
  }

  /* ---------- Cau hinh, sao luu, xuat ---------- */
  function renderSettings(){
    const y=String(state.year||2026);
    const cfg=state.taxConfigs?.[y]||DEFAULT_TAX_CONFIGS()[y]||DEFAULT_TAX_CONFIGS()["2026"];
    $("#settingsYearLabel").textContent=y;
    $("#settingSelf").value=money(cfg.self);
    $("#settingDependent").value=money(cfg.dependent);
    $("#settingOtherDeduction").value=money(cfg.otherDeduction||0);
    $("#bracketEditor").innerHTML=`<div class="bracket-head"><span>Bậc thuế</span><span>Đến ngưỡng (đồng/tháng)</span><span>Thuế suất (%)</span><span></span></div>`+
      cfg.brackets.map((b,i)=>`<div class="bracket-row" data-index="${i}"><b>Bậc ${i+1}</b><input class="br-limit currency-input" type="text" inputmode="numeric" value="${b.limit===null?"":money(b.limit)}" placeholder="${i===cfg.brackets.length-1?"Không giới hạn":"Nhập ngưỡng"}" ${i===cfg.brackets.length-1?'readonly':''}><input class="br-rate" type="number" min="0" max="100" step="0.1" value="${b.rate}"><button type="button" class="act del br-remove" data-remove-bracket="${i}" ${i===cfg.brackets.length-1?"disabled":""} title="Xóa bậc này">${ic("trash")}</button></div>`).join("");
    $$("#bracketEditor [data-remove-bracket]").forEach(btn=>btn.addEventListener("click",()=>removeBracket(Number(btn.dataset.removeBracket))));
  }
  function addBracket(){
    const rows=$$("#bracketEditor .bracket-row");
    if(rows.length>=12){notify("warn","Đã đạt số bậc tối đa","Có thể cấu hình tối đa 12 bậc thuế.");return}
    const last=rows[rows.length-1],lastRate=Number(last.querySelector(".br-rate").value)||35;
    const prev=rows.length>1?parseMoneyInput(rows[rows.length-2].querySelector(".br-limit").value):0;
    const next=Math.max(prev+10000000,rows.length*10000000);
    last.querySelector(".br-limit").readOnly=false;last.querySelector(".br-limit").value=money(next);
    last.querySelector(".br-limit").placeholder="Nhập ngưỡng";
    last.querySelector(".br-remove").disabled=false;
    const i=rows.length;
    const row=document.createElement("div");row.className="bracket-row";row.dataset.index=i;
    row.innerHTML=`<b>Bậc ${i+1}</b><input class="br-limit currency-input" type="text" inputmode="numeric" placeholder="Không giới hạn" readonly><input class="br-rate" type="number" min="0" max="100" step="0.1" value="${lastRate}"><button type="button" class="act del br-remove" data-remove-bracket="${i}" disabled title="Bậc cuối cùng">${ic("trash")}</button>`;
    $("#bracketEditor").appendChild(row);
    $$("#bracketEditor [data-remove-bracket]").forEach(btn=>btn.onclick=()=>removeBracket(Number(btn.dataset.removeBracket)));
  }
  function removeBracket(index){
    const rows=$$("#bracketEditor .bracket-row");if(rows.length<=2||index===rows.length-1)return;
    rows[index].remove();
    const current=$$("#bracketEditor .bracket-row");
    current.forEach((row,i)=>{
      row.dataset.index=i;row.querySelector("b").textContent=`Bậc ${i+1}`;
      const limit=row.querySelector(".br-limit"),remove=row.querySelector(".br-remove");
      limit.readOnly=i===current.length-1;
      if(i===current.length-1){limit.value="";limit.placeholder="Không giới hạn"}
      remove.disabled=i===current.length-1;remove.dataset.removeBracket=i;
      remove.onclick=()=>removeBracket(i);
    });
  }
  async function saveSettings(){
    const y=String(state.year||2026);
    const self=parseMoneyInput($("#settingSelf").value),dependent=parseMoneyInput($("#settingDependent").value),otherDeduction=parseMoneyInput($("#settingOtherDeduction").value);
    if(![self,dependent,otherDeduction].every(x=>Number.isFinite(x)&&x>=0)){notify("warn","Mức giảm trừ chưa hợp lệ","Vui lòng nhập các mức giảm trừ là số không âm.");return}
    const rows=$$("#bracketEditor .bracket-row"),brackets=[];
    for(let i=0;i<rows.length;i++){
      const limitText=rows[i].querySelector(".br-limit").value.trim(),rate=Number(rows[i].querySelector(".br-rate").value);
      const limit=limitText===""?null:parseMoneyInput(limitText);
      if(!Number.isFinite(rate)||rate<0||rate>100){notify("warn","Thuế suất chưa hợp lệ",`Vui lòng kiểm tra thuế suất ở bậc ${i+1}.`);return}
      if(i<rows.length-1&&(!Number.isFinite(limit)||limit<=0)){notify("warn","Ngưỡng thu nhập chưa hợp lệ",`Vui lòng nhập ngưỡng cho bậc ${i+1}.`);return}
      if(i===rows.length-1&&limit!==null){notify("warn","Bậc cuối chưa đúng","Hãy để trống ngưỡng của bậc thuế cuối cùng.");return}
      if(i>0&&limit!==null&&limit<=brackets[i-1].limit){notify("warn","Các ngưỡng chưa theo thứ tự","Mỗi ngưỡng phải lớn hơn ngưỡng của bậc đứng trước.");return}
      brackets.push({limit,rate});
    }
    if(brackets.length<2){notify("warn","Biểu thuế chưa đầy đủ","Cần ít nhất hai bậc thuế.");return}
    state.taxConfigs=state.taxConfigs||{};
    state.taxConfigs[y]={...(state.taxConfigs[y]||taxConfig()),self,dependent,otherDeduction,brackets};
    try{await persist()}catch(_){notify("error","Chưa lưu được cấu hình","Máy không cho phép lưu dữ liệu lúc này. Vui lòng thử lại.");return}
    $("#yearBadge").textContent=y;$("#settingsStatus").textContent=`Đã lưu cấu hình năm ${y} lúc ${new Date().toLocaleTimeString("vi-VN")}`;
    await renderAll();renderSettings();
    notify("success","Đã lưu cấu hình thuế",`Cấu hình năm ${y} đã được lưu. Dữ liệu lương của năm này được quản lý riêng.`);
  }
  function downloadBlob(blob,name){const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}

  /* ---------- Xuat Excel theo dung mau 18 cot (tao XLSX ngoai tuyen) ---------- */
  const xEsc=s=>String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
  const xCol=n=>{let s="";while(n){const r=(n-1)%26;s=String.fromCharCode(65+r)+s;n=Math.floor((n-1)/26)}return s};
  function xCell(ref,value,style=0){
    if(value===null||value===undefined||value==="")return `<c r="${ref}" s="${style}"/>`;
    if(typeof value==="number"&&Number.isFinite(value))return `<c r="${ref}" s="${style}"><v>${value}</v></c>`;
    return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xEsc(value)}</t></is></c>`;
  }
  function xRow(r,values,styleFor){
    return `<row r="${r}"${r<=4?' ht="'+(r===1?30:r===2?25:r===3?42:22)+'" customHeight="1"':""}>${values.map((v,i)=>xCell(xCol(i+1)+r,v,styleFor?styleFor(i,v):0)).join("")}</row>`;
  }
  function xCrc(bytes){
    let crc=-1;
    for(let i=0;i<bytes.length;i++){
      crc^=bytes[i];
      for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xEDB88320:0);
    }
    return (crc^-1)>>>0;
  }
  function xJoin(parts){
    const size=parts.reduce((n,p)=>n+p.length,0),out=new Uint8Array(size);let off=0;
    for(const p of parts){out.set(p,off);off+=p.length}return out;
  }
  function xZip(files){
    const enc=new TextEncoder(),local=[],central=[];let offset=0;
    const now=new Date(),tm=(now.getHours()<<11)|(now.getMinutes()<<5)|Math.floor(now.getSeconds()/2);
    const dt=((Math.max(1980,now.getFullYear())-1980)<<9)|((now.getMonth()+1)<<5)|now.getDate();
    for(const [name,content] of Object.entries(files)){
      const nb=enc.encode(name),data=enc.encode(content),crc=xCrc(data);
      const lh=new Uint8Array(30),lv=new DataView(lh.buffer);
      lv.setUint32(0,0x04034b50,true);lv.setUint16(4,20,true);lv.setUint16(6,0x0800,true);lv.setUint16(8,0,true);
      lv.setUint16(10,tm,true);lv.setUint16(12,dt,true);lv.setUint32(14,crc,true);lv.setUint32(18,data.length,true);lv.setUint32(22,data.length,true);
      lv.setUint16(26,nb.length,true);lv.setUint16(28,0,true);
      local.push(lh,nb,data);
      const ch=new Uint8Array(46),cv=new DataView(ch.buffer);
      cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x0800,true);cv.setUint16(10,0,true);
      cv.setUint16(12,tm,true);cv.setUint16(14,dt,true);cv.setUint32(16,crc,true);cv.setUint32(20,data.length,true);cv.setUint32(24,data.length,true);
      cv.setUint16(28,nb.length,true);cv.setUint16(30,0,true);cv.setUint16(32,0,true);cv.setUint16(34,0,true);cv.setUint16(36,0,true);
      cv.setUint32(38,0,true);cv.setUint32(42,offset,true);
      central.push(ch,nb);offset+=lh.length+nb.length+data.length;
    }
    const cd=xJoin(central),cdOffset=offset;
    const end=new Uint8Array(22),ev=new DataView(end.buffer);
    ev.setUint32(0,0x06054b50,true);ev.setUint16(4,0,true);ev.setUint16(6,0,true);
    ev.setUint16(8,Object.keys(files).length,true);ev.setUint16(10,Object.keys(files).length,true);
    ev.setUint32(12,cd.length,true);ev.setUint32(16,cdOffset,true);ev.setUint16(20,0,true);
    return new Blob([xJoin([...local,cd,end])],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
  }
  function exportMonthly(){
    const m=viewMonth,batch=m&&activeMonths()[m];
    if(!batch){notify("info","Chưa có dữ liệu","Hãy chọn tháng đã nhập bảng lương trước khi xuất Excel.");return}
    const cfg=taxConfig();
    const all=["SQ","CN"].flatMap(t=>(batch[t]||[]).map(p=>({p,t})));
    if(!all.length){notify("info","Danh sách đang trống","Tháng này chưa có dữ liệu để xuất Excel.");return}
    const calcRows=all.map(({p,t})=>({p,t,x:taxForPerson(p,cfg)}));
    const sum=(arr,k)=>arr.reduce((n,r)=>n+(r.x?Number(r.x[k])||0:0),0);
    const makeSummary=(arr,label)=>{
      const valid=arr.filter(r=>r.x);
      return [label,"",...["totalIncome","salary","bonus","otherIncome","deductions","personal","dependent","insurance","otherDeduction","taxable"].map(k=>sum(valid,k)),"",sum(valid,"taxTotal"),sum(valid,"reduction"),sum(valid,"actual"),sum(valid,"paid"),sum(valid,"remaining")];
    };
    const sq=calcRows.filter(r=>r.t==="SQ"),cn=calcRows.filter(r=>r.t==="CN");
    const headers=[
      ["số TT","Họ và tên","Thu nhập chịu thuế","","","","Các khoản giảm trừ","","","","","Thu nhập tính thuế","Thuế suất (%)","Số tiền phải nộp","","","Tiền thuế đã nộp","Tiền thuế còn phải nộp"],
      ["","","Tổng số","Trong đó","","","Tổng số","Trong đó","","","","","","Tổng số","Giảm thuế","Thực tế nộp","",""],
      ["","","","Lương, phụ cấp","Thưởng","Khác","","Cho bản thân","Cho người phụ thuộc","BHXH,BHYT","Khác","","","","","","",""],
      [1,2,"3=4+5+6",4,5,6,"7=8+9+10+11",8,9,10,11,"12=3-7",13,14,15,"16=14-15",17,"18=16-17"]
    ];
    const merges=["A1:A3","B1:B3","C1:F1","G1:K1","L1:L3","M1:M3","N1:P1","Q1:Q3","R1:R3","C2:C3","D2:F2","G2:G3","H2:K2","N2:N3","O2:O3","P2:P3"];
    const dataFor=arr=>arr.map(({p,x},i)=>{
      const ins=insTotal(p),otherIncome=Number(p.otherIncome)||0;
      return [i+1,p.name,
        x?x.totalIncome:"",p.salary??"",p.bonus??"",otherIncome,
        x?x.deductions:"",x?x.personal:cfg.self,x?x.dependent:"",ins??"",x?x.otherDeduction:(p.otherDeduction??cfg.otherDeduction??0),
        x?x.taxable:"",x&&!x.negative?x.rate/100:"",x&&!x.negative?x.taxTotal:"",x?(x.negative?"":x.reduction):(Number(p.taxReduction)||0),
        x&&!x.negative?x.actual:"",x&&x.negative?"":(Number(p.taxPaid)||0),x&&!x.negative?x.remaining:""];
    });
    const makeSheet=(name,arr,summaryRows)=>{
      const rowsXml=[];
      for(let r=1;r<=4;r++)rowsXml.push(xRow(r,headers[r-1],()=>1));
      let rowNo=5;
      for(const row of dataFor(arr)){
        rowsXml.push(xRow(rowNo,row,(i)=>i===0?3:i===1?4:i===12?7:2));
        rowNo++;
      }
      for(const row of summaryRows){
        rowsXml.push(xRow(rowNo,row,(i)=>i===0?6:(i===1?6:(i===12?7:5))));
        rowNo++;
      }
      const last=rowNo-1;
      const sheetMerges=[...merges,...summaryRows.map((_,i)=>`A${last-summaryRows.length+1+i}:B${last-summaryRows.length+1+i}`)];
      const cols=[7,31,17,16,12,12,18,17,20,16,12,17,13,16,14,16,17,19].map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join("");
      return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:R${last}"/><sheetViews><sheetView workbookViewId="0"><pane xSplit="2" ySplit="4" topLeftCell="C5" activePane="bottomRight" state="frozen"/><selection pane="bottomRight" activeCell="C5" sqref="C5"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="21"/><cols>${cols}</cols><sheetData>${rowsXml.join("")}</sheetData><mergeCells count="${sheetMerges.length}">${sheetMerges.map(x=>`<mergeCell ref="${x}"/>`).join("")}</mergeCells><pageMargins left="0.25" right="0.25" top="0.5" bottom="0.5" header="0.2" footer="0.2"/><pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0" paperSize="9"/></worksheet>`;
    };
    const summarySQ=[makeSummary(sq,`CỘNG SQ · ${sq.length} Đồng chí`)];
    const summaryCN=[makeSummary(cn,`CỘNG CN · ${cn.length} Đồng chí`)];
    const summaryTotal=[
      makeSummary(sq,`CỘNG SQ · ${sq.length} Đồng chí`),
      makeSummary(cn,`CỘNG CN · ${cn.length} Đồng chí`),
      makeSummary(calcRows,`TỔNG CỘNG · ${calcRows.length} Đồng chí`)
    ];
    const sheetSQ=makeSheet("SQ",sq,summarySQ);
    const sheetCN=makeSheet("CN",cn,summaryCN);
    const sheetTotal=makeSheet("Tong",calcRows,summaryTotal);
    const styles=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="12"/><name val="Times New Roman"/><family val="1"/></font><font><b/><sz val="12"/><name val="Times New Roman"/><family val="1"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFD0D0D0"/></left><right style="thin"><color rgb="FFD0D0D0"/></right><top style="thin"><color rgb="FFD0D0D0"/></top><bottom style="thin"><color rgb="FFD0D0D0"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="8"><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0"><alignment vertical="center"/></xf><xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="3" fontId="0" fillId="0" borderId="1" xfId="0"><alignment horizontal="right" vertical="center"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0"><alignment horizontal="left" vertical="center"/></xf><xf numFmtId="3" fontId="1" fillId="0" borderId="1" xfId="0"><alignment horizontal="right" vertical="center"/></xf><xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0"><alignment horizontal="left" vertical="center"/></xf><xf numFmtId="10" fontId="0" fillId="0" borderId="1" xfId="0"><alignment horizontal="center" vertical="center"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
    const contentTypes=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`;
    const rootRels=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
    const workbook=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="SQ" sheetId="1" r:id="rId1"/><sheet name="CN" sheetId="2" r:id="rId2"/><sheet name="Tổng" sheetId="3" r:id="rId3"/></sheets></workbook>`;
    const wbRels=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/><Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
    const blob=xZip({"[Content_Types].xml":contentTypes,"_rels/.rels":rootRels,"xl/workbook.xml":workbook,"xl/_rels/workbook.xml.rels":wbRels,"xl/styles.xml":styles,"xl/worksheets/sheet1.xml":sheetSQ,"xl/worksheets/sheet2.xml":sheetCN,"xl/worksheets/sheet3.xml":sheetTotal});
    const fname=`Thue_TNCN_thang_${String(m).padStart(2,"0")}_${state.year}.xlsx`;
    downloadBlob(blob,fname);
    notify("success","Đã xuất bảng tính Excel",`Đã xuất dữ liệu tháng ${String(m).padStart(2,"0")} thành 3 sheet SQ, CN và Tổng, theo mẫu 18 cột. File “${fname}” đã được tải xuống.`);
  }

  function exportAnnualTax(){
    const cfg=taxConfig();
    const people=annualSortedPeople(allPeople());
    if(!people.length){notify("info","Chưa có dữ liệu","Hãy nhập bảng lương của ít nhất một tháng trước khi xuất Excel quyết toán năm.");return}
    const calcRows=people.map(p=>({p,t:p.type,x:annualTaxForPerson(p,cfg)}));
    const sum=(arr,k)=>arr.reduce((n,r)=>n+(r.x&&r.x.complete?Number(r.x[k])||0:0),0);
    const makeSummary=(arr,label)=>{
      const valid=arr.filter(r=>r.x);
      return [label,"",...["totalIncome","salary","bonus","otherIncome","deductions","personal","dependent","insurance","otherDeduction","taxable"].map(k=>sum(valid,k)),"",sum(valid,"taxTotal"),sum(valid,"reduction"),sum(valid,"actual"),sum(valid,"paid"),sum(valid,"remaining")];
    };
    const sq=calcRows.filter(r=>r.t==="SQ"),cn=calcRows.filter(r=>r.t==="CN");
    const headers=[
      ["số TT","Họ và tên","Thu nhập chịu thuế","","","","Các khoản giảm trừ","","","","","Thu nhập tính thuế","Thuế suất (%)","Số tiền phải nộp","","","Tiền thuế đã nộp","Tiền thuế còn phải nộp"],
      ["","","Tổng số","Trong đó","","","Tổng số","Trong đó","","","","","","Tổng số","Giảm thuế","Thực tế nộp","",""],
      ["","","","Lương, phụ cấp","Thưởng","Khác","","Cho bản thân","Cho người phụ thuộc","BHXH,BHYT","Khác","","","","","","",""],
      [1,2,"3=4+5+6",4,5,6,"7=8+9+10+11",8,9,10,11,"12=3-7",13,14,15,"16=14-15",17,"18=16-17"]
    ];
    const merges=["A1:A3","B1:B3","C1:F1","G1:K1","L1:L3","M1:M3","N1:P1","Q1:Q3","R1:R3","C2:C3","D2:F2","G2:G3","H2:K2","N2:N3","O2:O3","P2:P3"];
    const dataFor=arr=>arr.map(({p,x},i)=>{
      const complete=!!(x&&x.complete);
      return [i+1,p.name,
        complete?x.totalIncome:"",complete?x.salary:"",complete?x.bonus:"",complete?x.otherIncome:"",
        complete?x.deductions:"",complete?x.personal:"",complete?x.dependent:"",complete?x.insurance:"",complete?x.otherDeduction:"",
        complete?x.taxable:"",complete&&!x.negative?x.rate/100:"",complete&&!x.negative?x.taxTotal:"",x&&x.negative?"":(Number(x?.reduction)||0),
        complete&&!x.negative?x.actual:"",x&&x.negative?"":(Number(x?.paid)||0),complete&&!x.negative?x.remaining:""];
    });
    const makeSheet=(name,arr,summaryRows)=>{
      const rowsXml=[];
      for(let r=1;r<=4;r++)rowsXml.push(xRow(r,headers[r-1],()=>1));
      let rowNo=5;
      for(const row of dataFor(arr)){
        rowsXml.push(xRow(rowNo,row,(i)=>i===0?3:i===1?4:i===12?7:2));
        rowNo++;
      }
      for(const row of summaryRows){
        rowsXml.push(xRow(rowNo,row,(i)=>i===0?6:(i===1?6:(i===12?7:5))));
        rowNo++;
      }
      const last=rowNo-1;
      const sheetMerges=[...merges,...summaryRows.map((_,i)=>`A${last-summaryRows.length+1+i}:B${last-summaryRows.length+1+i}`)];
      const cols=[7,31,17,16,12,12,18,17,20,16,12,17,13,16,14,16,17,19].map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join("");
      return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:R${last}"/><sheetViews><sheetView workbookViewId="0"><pane xSplit="2" ySplit="4" topLeftCell="C5" activePane="bottomRight" state="frozen"/><selection pane="bottomRight" activeCell="C5" sqref="C5"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="21"/><cols>${cols}</cols><sheetData>${rowsXml.join("")}</sheetData><mergeCells count="${sheetMerges.length}">${sheetMerges.map(x=>`<mergeCell ref="${x}"/>`).join("")}</mergeCells><pageMargins left="0.25" right="0.25" top="0.5" bottom="0.5" header="0.2" footer="0.2"/><pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0" paperSize="9"/></worksheet>`;
    };
    const summarySQ=[makeSummary(sq,`CỘNG SQ · ${sq.length} Đồng chí`)];
    const summaryCN=[makeSummary(cn,`CỘNG CN · ${cn.length} Đồng chí`)];
    const summaryTotal=[
      makeSummary(sq,`CỘNG SQ · ${sq.length} Đồng chí`),
      makeSummary(cn,`CỘNG CN · ${cn.length} Đồng chí`),
      makeSummary(calcRows,`TỔNG CỘNG · ${calcRows.length} Đồng chí`)
    ];
    const sheetSQ=makeSheet("SQ",sq,summarySQ);
    const sheetCN=makeSheet("CN",cn,summaryCN);
    const sheetTotal=makeSheet("Tong",calcRows,summaryTotal);
    const styles=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="12"/><name val="Times New Roman"/><family val="1"/></font><font><b/><sz val="12"/><name val="Times New Roman"/><family val="1"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFD0D0D0"/></left><right style="thin"><color rgb="FFD0D0D0"/></right><top style="thin"><color rgb="FFD0D0D0"/></top><bottom style="thin"><color rgb="FFD0D0D0"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="8"><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0"><alignment vertical="center"/></xf><xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="3" fontId="0" fillId="0" borderId="1" xfId="0"><alignment horizontal="right" vertical="center"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0"><alignment horizontal="left" vertical="center"/></xf><xf numFmtId="3" fontId="1" fillId="0" borderId="1" xfId="0"><alignment horizontal="right" vertical="center"/></xf><xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0"><alignment horizontal="left" vertical="center"/></xf><xf numFmtId="10" fontId="0" fillId="0" borderId="1" xfId="0"><alignment horizontal="center" vertical="center"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
    const contentTypes=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`;
    const rootRels=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
    const workbook=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="SQ" sheetId="1" r:id="rId1"/><sheet name="CN" sheetId="2" r:id="rId2"/><sheet name="Tổng" sheetId="3" r:id="rId3"/></sheets></workbook>`;
    const wbRels=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/><Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
    const blob=xZip({"[Content_Types].xml":contentTypes,"_rels/.rels":rootRels,"xl/workbook.xml":workbook,"xl/_rels/workbook.xml.rels":wbRels,"xl/styles.xml":styles,"xl/worksheets/sheet1.xml":sheetSQ,"xl/worksheets/sheet2.xml":sheetCN,"xl/worksheets/sheet3.xml":sheetTotal});
    const fname=`Thue_TNCN_quyet_toan_nam_${state.year}.xlsx`;
    downloadBlob(blob,fname);
    notify("success","Đã xuất bảng tính Excel",`Đã xuất danh sách thuế TNCN quyết toán năm ${state.year} thành 3 sheet SQ, CN và Tổng, theo mẫu 18 cột. Các trường hợp thiếu dữ liệu bắt buộc được để trống ở phần tính thuế, không tự coi là 0. File “${fname}” đã được tải xuống.`);
  }

  async function exportAnnual(){
    const people=annualPeopleFiltered();
    if(!people.length){
      const any=allPeople().length;
      notify("info",any?"Không có Đồng chí nào để xuất":"Chưa có gì để xuất",any?"Bộ lọc hoặc ô tìm kiếm hiện không khớp Đồng chí nào. Đồng chí hãy bỏ lọc hoặc đổi từ khóa rồi xuất lại.":"Danh sách năm đang trống. Hãy nhập bảng lương của ít nhất một tháng rồi thử lại.");return;
    }
    const y=state.year,LASTCOL=17;
    // Mô tả bộ lọc đang áp dụng để ghi vào file, tránh nhầm với danh sách đầy đủ.
    const type=$("#annualPeopleType").value||"ALL",kw=($("#annualPeopleSearch").value||"").trim(),unitText=ufDescribe("annualPeople");
    const filt=[type!=="ALL"?`Thành phần: ${type}`:"",unitText?`Đơn vị: ${unitText}`:"",kw?`Từ khóa: “${kw}”`:""].filter(Boolean);
    const monthsOf=p=>new Set(p.months.map(Number));
    const rows=[];
    rows.push(xRow(1,["DANH SÁCH NHL QUYẾT TOÁN NĂM "+y,...Array(LASTCOL-1).fill("")],()=>5));
    rows.push(xRow(2,["Chú thích: X là đã quyết toán tháng đó."+(filt.length?"   |   Bộ lọc: "+filt.join(" · "):""),...Array(LASTCOL-1).fill("")],()=>6));
    rows.push(xRow(3,["STT","Họ và tên","ĐV","Thành phần","THÁNG",...Array(11).fill(""),"Số tháng quyết toán"],()=>1));
    rows.push(xRow(4,["","","","",...Array.from({length:12},(_,k)=>k+1),""],()=>1));
    let r=5;
    const total=new Array(12).fill(0);let totalMonths=0;
    people.forEach((p,i)=>{
      const ms=monthsOf(p);
      const cells=[i+1,p.name,p.unit||"",typeLabel(p.type),...Array.from({length:12},(_,k)=>{const has=ms.has(k+1);if(has)total[k]++;return has?"X":""}),ms.size];
      totalMonths+=ms.size;
      rows.push(xRow(r,cells,c=>c===0||c===3||c===16?2:c===1||c===2?3:4));r++;
    });
    rows.push(xRow(r,[`CỘNG · ${people.length} Đồng chí`,"","","",...total,totalMonths],c=>c<4?7:8));
    const last=r;
    const merges=["A1:Q1","A2:Q2","A3:A4","B3:B4","C3:C4","D3:D4","E3:P3","Q3:Q4",`A${last}:D${last}`];
    const widths=[6,30,22,12,...Array(12).fill(5.2),14];
    const cols=widths.map((w,k)=>`<col min="${k+1}" max="${k+1}" width="${w}" customWidth="1"/>`).join("");
    const sheet=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:Q${last}"/><sheetViews><sheetView workbookViewId="0"><pane xSplit="3" ySplit="4" topLeftCell="D5" activePane="bottomRight" state="frozen"/><selection pane="bottomRight" activeCell="D5" sqref="D5"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="21"/><cols>${cols}</cols><sheetData>${rows.join("")}</sheetData><autoFilter ref="A4:Q${last-1}"/><mergeCells count="${merges.length}">${merges.map(x=>`<mergeCell ref="${x}"/>`).join("")}</mergeCells><pageMargins left="0.3" right="0.3" top="0.5" bottom="0.5" header="0.2" footer="0.2"/><pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0" paperSize="9"/></worksheet>`;
    const bd=`<border><left style="thin"><color rgb="FF7F7F7F"/></left><right style="thin"><color rgb="FF7F7F7F"/></right><top style="thin"><color rgb="FF7F7F7F"/></top><bottom style="thin"><color rgb="FF7F7F7F"/></bottom><diagonal/></border>`;
    const xf=(font,fill,border,h,wrap)=>`<xf numFmtId="0" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${h}" vertical="center"${wrap?' wrapText="1"':""}/></xf>`;
    const styles=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="5"><font><sz val="12"/><name val="Times New Roman"/><family val="1"/></font><font><b/><sz val="12"/><name val="Times New Roman"/><family val="1"/></font><font><b/><sz val="15"/><name val="Times New Roman"/><family val="1"/></font><font><i/><sz val="11"/><name val="Times New Roman"/><family val="1"/></font><font><b/><sz val="12"/><color rgb="FF1B6B3E"/><name val="Times New Roman"/><family val="1"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDCEBDD"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF1E3B0"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>${bd}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="9">${xf(0,0,1,"left")}${xf(1,2,1,"center",true)}${xf(0,0,1,"center")}${xf(0,0,1,"left")}${xf(4,0,1,"center")}${xf(2,0,0,"center")}${xf(3,0,0,"left")}${xf(1,3,1,"left")}${xf(1,3,1,"center")}</cellXfs></styleSheet>`;
    const contentTypes=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`;
    const rootRels=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
    const workbook=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="NHL ${y}" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'NHL ${y}'!$A$4:$Q$${last-1}</definedName></definedNames></workbook>`;
    const wbRels=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
    const blob=xZip({"[Content_Types].xml":contentTypes,"_rels/.rels":rootRels,"xl/workbook.xml":workbook,"xl/_rels/workbook.xml.rels":wbRels,"xl/styles.xml":styles,"xl/worksheets/sheet1.xml":sheet});
    const fname=`Danh_sach_NHL_quyet_toan_nam_${y}.xlsx`;
    downloadBlob(blob,fname);
    notify("success","Đã xuất bảng tính Excel",`Danh sách ${people.length} Đồng chí quyết toán năm ${y} đã được xuất ra file Excel “${fname}”: mỗi Đồng chí một dòng, các cột 1 đến 12 là 12 tháng, ô nào có X là đã quyết toán tháng đó.${filt.length?` Danh sách này đang được lọc theo ${filt.join("; ")}.`:""} File thường nằm trong thư mục Tải xuống (Downloads) của máy.`);
  }

  async function backup(){
    if(!Object.keys(activeMonths()).length){
      const go=await ask({type:"info",title:"Chưa có dữ liệu lương",text:"Hiện chưa nhập tháng nào. Bản sao lưu sẽ chỉ chứa các thiết lập. Đồng chí vẫn muốn tải?",ok:"Vẫn tải",cancel:"Hủy"});
      if(!go)return;
    }
    const fname=`Sao_luu_TNCN_${state.year}.json`;
    downloadBlob(new Blob([JSON.stringify({app:"TNCN_QDND_OFFLINE",version:3,exportedAt:new Date().toISOString(),state},null,2)],{type:"application/json"}),fname);
    $("#backupStatus").textContent=`Đã tạo bản sao lưu lúc ${new Date().toLocaleTimeString("vi-VN")}.`;
    notify("success","Đã tạo bản sao lưu",`File “${fname}” chứa dữ liệu lương của các năm đã nhập, cấu hình thuế và thông tin cá nhân. Hãy cất giữ cẩn thận và không gửi qua kênh không an toàn.`);
  }
  async function restore(e){
    const f=e.target.files[0];if(!f)return;
    try{
      let obj;try{obj=JSON.parse(await f.text())}catch{throw new UserError("File này không đọc được. Hãy chọn đúng file sao lưu do ứng dụng tạo ra.")}
      if(!obj||obj.app!=="TNCN_QDND_OFFLINE"||!obj.state||(!obj.state.months&&!obj.state.dataByYear))throw new UserError("File này không phải bản sao lưu của ứng dụng. Hãy chọn đúng file “Sao_luu_TNCN_….json”.");
      const incoming=sanitizeState(obj.state);const nm=Object.keys(incoming.dataByYear[String(incoming.year)]||{}).length;
      const yes=await ask({type:"warn",title:"Khôi phục từ bản sao lưu?",text:`Bản sao lưu có dữ liệu của ${nm} tháng (năm ${incoming.year}). Dữ liệu hiện có trên máy sẽ được thay thế hoàn toàn.`,ok:"Khôi phục",cancel:"Hủy"});
      if(!yes)return;
      state=incoming;await persist();await loadState();pending=null;importMonth=null;viewMonth=null;uploadMode=false;await renderAll();showView("home");
      $("#backupStatus").textContent="Đã khôi phục dữ liệu.";
      notify("success","Khôi phục thành công",`Đã nạp lại dữ liệu của ${nm} tháng, năm ${state.year}.`);
    }catch(err){
      const msg=err instanceof UserError?err.message:"Không khôi phục được. Vui lòng thử lại với file sao lưu khác.";
      $("#backupStatus").textContent="Chưa khôi phục được.";notify("error","Chưa khôi phục được",msg,"Đóng");
    }finally{e.target.value=""}
  }
  async function clearData(){
    const a=await ask({type:"danger",title:"Xóa toàn bộ dữ liệu?",text:"Tất cả dữ liệu lương và thiết lập trên máy này sẽ bị xóa. Hãy chắc chắn Đồng chí đã tải bản sao lưu.",ok:"Tiếp tục",cancel:"Hủy"});if(!a)return;
    const b=await ask({type:"danger",title:"Xác nhận lần cuối",text:"Dữ liệu đã được sao lưu và Đồng chí được phép xóa? Sau bước này không thể lấy lại.",ok:"Xóa vĩnh viễn",cancel:"Quay lại"});if(!b)return;
    await dbClear();state=DEFAULT_STATE();await persist();await loadState();pending=null;importMonth=null;viewMonth=null;uploadMode=false;await renderAll();showView("home");
    notify("success","Đã xóa dữ liệu","Toàn bộ dữ liệu trên máy này đã được xóa. Đồng chí có thể bắt đầu nhập lại từ đầu.");
  }
  // Phuc vu kiem thu tu dong; khong dung trong thao tac thong thuong.
  window.__tncnReadXlsx = readXlsx;
  window.__tncnParsePeople = parsePeople;

  async function init(){
    await openDB();await loadState();setup();initSidebar();initTopbar();initFooterAndClock();await renderAll();
    $("#appLayout").hidden=true;
    $("#welcomeScreen").hidden=false;
  }
  return {init};
})();
document.addEventListener("DOMContentLoaded",()=>TNCN.init().catch(()=>{document.body.insertAdjacentHTML("afterbegin",'<div class="fatal">Không khởi động được ứng dụng. Vui lòng mở bằng Google Chrome hoặc Microsoft Edge bản mới, rồi thử lại.</div>')}));
