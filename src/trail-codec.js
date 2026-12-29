// Restore exact vertex bytes from the component deltas and byte planes emitted
// by tools/bake.cjs. This includes floating-point bit patterns (no rounding).
function decodeTrailHeader(bytes){
  const length=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(0,true);
  let at=4+length;
  const data=JSON.parse(new TextDecoder().decode(bytes.subarray(4,at)));
  if(data.version!==4)throw Error('雪路数据版本不符');
  for(const m of Object.values(data.models||{})){
    for(const [name,[size,stride,count]] of Object.entries(m)){
      if(![1,2,4].includes(size)||!Number.isSafeInteger(count)||count<0||
        ![1,2,3].includes(stride)||at+count*size>bytes.length)throw Error('模型数据不完整');
      const raw=new Uint8Array(count*size);
      const words=size===1?raw:size===2?new Uint16Array(raw.buffer):new Uint32Array(raw.buffer);
      for(let i=0;i<count;i++){
        let v=bytes[at+i];
        for(let j=1;j<size;j++)v|=bytes[at+i+j*count]<<(8*j);
        words[i]=(i<stride?0:words[i-stride])+((v>>>1)^-(v&1));
      }
      at+=count*size;
      m[name]=count?raw.buffer:null;
    }
  }
  if(at!==bytes.length)throw Error('雪路模型长度不符');
  return data;
}
function restorePineSnow({position,normal,color,index}){
  const out=new Uint8Array(8+position.byteLength+normal.byteLength+color.byteLength+index.byteLength);
  new Uint32Array(out.buffer,0,2).set([color.byteLength,index.byteLength/6]);
  let at=8;
  for(const part of [position,normal,color,index]){
    out.set(new Uint8Array(part),at);at+=part.byteLength;
  }
  return out;
}
if(typeof module==='object'&&module.exports)module.exports=decodeTrailHeader;
