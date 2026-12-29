// Resource Timing hides transferSize on cross-origin responses without TAO.
// Read Chrome's network counters for both routes, including interrupted bodies.
'use strict';
module.exports = function networkMetrics(cdp){
  const items = new Map();
  const opening = /\/(?:light-[^/]+|walk\.bin|(?:grove|pines|(?:sky|slope)-[a-z]+)\.pack|entry\.js|three\.min\.js)$/;
  cdp.on('Network.requestWillBeSent',({requestId,request,type})=>{
    const url = new URL(request.url);
    if(!/^https?:$/.test(url.protocol))return;
    items.set(requestId,{host:url.host,entry:type==='Document'||opening.test(url.pathname),
      bytes:0,canceled:false,failed:false});
  });
  cdp.on('Network.responseReceived',({requestId,response})=>{
    const row=items.get(requestId);
    if(row)row.failed=response.status>=400;
  });
  cdp.on('Network.dataReceived',({requestId,encodedDataLength})=>{
    const row=items.get(requestId);
    if(row)row.bytes+=Math.max(0,encodedDataLength);
  });
  cdp.on('Network.loadingFinished',({requestId,encodedDataLength})=>{
    const row=items.get(requestId);
    if(row)row.bytes=encodedDataLength;
  });
  cdp.on('Network.loadingFailed',({requestId,canceled,errorText})=>{
    const row=items.get(requestId);
    if(!row)return;
    row.canceled=!!canceled||errorText==='net::ERR_ABORTED';
    row.failed=!row.canceled;
  });
  return (entryOnly=false)=>{
    const totals={requests:0,bytes:0,canceled:0,failed:0};
    const origins=Object.create(null);
    for(const row of items.values()){
      if(entryOnly&&!row.entry)continue;
      const origin=origins[row.host]??={requests:0,bytes:0};
      origin.requests++;origin.bytes+=row.bytes;
      totals.requests++;totals.bytes+=row.bytes;
      totals.canceled+=+row.canceled;totals.failed+=+row.failed;
    }
    return {...totals,origins};
  };
};
