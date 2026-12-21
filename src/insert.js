import {original,bores,rounded} from './changes.js'
export function drawing(p,rev='B',state='待复核',overlay=true){
 const s=6,X=x=>110+s*x,Y=y=>436-s*y
 const line=(x,y,a,b,c='#7391a7',attr='')=>`<path d="M${x} ${y} L${a} ${b}" fill="none" stroke="${c}" ${attr}/>`
 const txt=(x,y,label,c='#233e54',attr='')=>`<text x="${x}" y="${y}" fill="${c}" ${attr}>${label}</text>`
 const slot=(q,attr)=>`<rect x="${X(q.x-q.w/2)}" y="${Y(q.y+q.h/2)}" width="${q.w*s}" height="${q.h*s}" rx="${q.r*s}" ${attr}/>`
 const teal='#007d74',amber='#be6315',navy='#183956'
 const hx=(x1,x2,y,t,c)=>line(x1,y,x2,y,c,'stroke-width="1.6"')+[x1,x2].map(x=>line(x-4,y+6,x+4,y-6,c,'stroke-width="2"')).join('')+txt((x1+x2)/2,y-8,t,c)
 const vy=(x,y1,y2,t,c)=>line(x,y1,x,y2,c,'stroke-width="1.6"')+[y1,y2].map(y=>line(x-5,y+4,x+5,y-4,c,'stroke-width="2"')).join('')+txt(x-9,(y1+y2)/2,t,c,`transform="rotate(-90 ${x-9} ${(y1+y2)/2})"`)
 const dx=rounded(p.x-original.x),dy=rounded(p.y-original.y)
 const prev=overlay&&(dx||dy||p.w!==original.w||p.h!==original.h||p.r!==original.r)
 return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="552" viewBox="0 0 800 552" font-family="Microsoft YaHei, sans-serif" font-weight="600" text-anchor="middle" font-size="18" role="img" aria-label="INS-017 镶件俯视图，单位毫米">
 <defs><pattern id="r-grid" width="30" height="30" patternUnits="userSpaceOnUse"><path d="M30 0H0V30" fill="none" stroke="#dfeaf1"/></pattern></defs>
 <rect width="800" height="552" fill="#f9fcfe"/><rect width="800" height="552" fill="url(#r-grid)"/>
 <rect x="110" y="76" width="576" height="360" fill="#deebf2" stroke="${navy}" stroke-width="3" rx="1"/>
 ${line(110,76,110,26)+line(686,76,686,26)+hx(110,686,36,96,navy)+line(686,76,750,76)+line(686,436,750,436)+vy(740,76,436,60,navy)}
 ${bores.map(([i,j])=>{const x=X(i),y=Y(j),r=p.d*3;return `<circle cx="${x}" cy="${y}" r="${r}" stroke="${navy}" stroke-width="2.5" fill="#f9fcfe"/>`+line(x-r-8,y,x+r+8,y)+line(x,y-r-8,x,y+r+8)}).join('')}
 ${slot(p,'fill="#a1e8db" stroke="'+teal+'" stroke-width="3"')}
 ${prev?slot(original,'stroke="'+amber+'" stroke-width="3" stroke-dasharray="8 5" fill="none"'):''}
 ${line(X(p.x),Y(p.y+p.h/2)-8,X(p.x),486,teal,'stroke-dasharray="8 4 2 4"')+line(53,Y(p.y),X(p.x+p.w/2)+10,Y(p.y),teal,'stroke-dasharray="8 4 2 4"')}
 ${line(53,436,110,436)+line(110,436,110,486)+vy(61,Y(p.y),436,'Y '+p.y,teal)+hx(110,X(p.x),477,'X '+p.x,teal)}
 ${prev&&dx&&Math.abs(dx)>6?line(X(32),Y(30),X(32),60,amber,'stroke-dasharray="5 5"')+line(X(p.x),Y(p.y),X(p.x),60,teal,'stroke-dasharray="5 5"')+hx(X(32),X(p.x),67,(dx>0?'+':'')+dx,amber):''}
 <circle cx="${X(p.x)}" cy="${Y(p.y)}" r="6" fill="${teal}" stroke="white" stroke-width="2"/>
 ${slot(p,'data-handle="slot" fill="transparent" style="cursor:move;touch-action:none"')}
 <rect y="502" width="800" height="50" fill="#183956"/>
 ${txt(22,534,'INS-017  /  '+rev+'  ·  '+state,'white','text-anchor="start"')+txt(777,534,`槽 ${p.w} × ${p.h}   R${p.r}     4 × Ø${p.d}     板厚 ${p.t} mm`,'white','text-anchor="end"')}</svg>`
}
