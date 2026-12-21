#target aftereffects
(function (host) {
 var w = host instanceof Panel ? host : new Window('palette','NEXFX Precomp Manager v3.1',undefined,{resizeable:true});
 w.orientation='column'; w.alignChildren=['fill','top']; w.spacing=5; w.margins=8;
 var header=w.add('statictext',undefined,'NEXFX  /  PRECOMP  3.1'); header.graphics.font=ScriptUI.newFont('Arial','BOLD',16);
 var tabs=w.add('tabbedpanel'); tabs.alignChildren=['fill','top']; tabs.preferredSize=[320,390];
 var section='NEXFX_Precomp_Manager';
 function load(k,d){return app.settings.haveSetting(section,k)?app.settings.getSetting(section,k):d;}
 function save(k,v){app.settings.saveSetting(section,k,String(v));}
 function row(p){var g=p.add('group');g.alignChildren=['left','center'];g.spacing=5;return g;}
 function field(p,label,value,n){var g=row(p);g.add('statictext',undefined,label);var e=g.add('edittext',undefined,value);e.characters=n;return e;}
 function check(p,label,value){var c=p.add('checkbox',undefined,label);c.value=value;return c;}
 function panel(label){var p=tabs.add('tab',undefined,label);p.orientation='column';p.alignChildren=['fill','top'];p.spacing=5;p.margins=9;return p;}
 function comp(quiet){
  var c=app.project.activeItem;
  if(c instanceof CompItem && c.selectedLayers.length) return c;
  // Project panel folder selection can hide the active timeline from activeItem.
  var candidates=[];
  for(var i=1;i<=app.project.numItems;i++){
   var item=app.project.item(i);
   if(item instanceof CompItem && item.selectedLayers.length) candidates.push(item);
  }
  if(candidates.length===1){
   if(!quiet && !confirm('Use timeline: '+candidates[0].name+' ('+candidates[0].selectedLayers.length+' selected layers)?')) throw Error('Cancelled.');
   return candidates[0];
  }
  if(candidates.length>1) throw Error('Multiple timelines have selected layers. Click the intended Timeline and deselect layers in other comps, then retry.');
  if(c instanceof CompItem)return c;
  throw Error('Click the intended Timeline and select layers first.');
 }
 function layers(c){var a=c.selectedLayers.slice(0);if(!a.length)throw Error('Select layers in the Timeline.');for(var i=0;i<a.length;i++)if(a[i].locked)throw Error('Unlock selected layers first.');return a;}
 function run(label,fn){app.beginUndoGroup(label);try{fn();status.text='Done: '+label;}catch(e){status.text='Error: '+e.message;alert(e.message+'\nLine: '+e.line+'\nIf changes were made, use Undo.');}finally{app.endUndoGroup();}}
 var p=panel('Precomp');
 var names=row(p); names.add('statictext',undefined,'Prefix'); var prefix=names.add('edittext',undefined,load('prefix',''));prefix.characters=8; names.add('statictext',undefined,'Shot');var shot=names.add('edittext',undefined,load('shot','01'));shot.characters=3; names.add('statictext',undefined,'v');var version=names.add('edittext',undefined,load('version','00x'));version.characters=4;
 var modeRow=row(p);modeRow.add('statictext',undefined,'Name type');var mode=modeRow.add('dropdownlist',undefined,['Version','MATTE','Precomp','Custom','KEY']);mode.selection=0;
 var suffix=field(p,'Custom suffix',load('suffix','CLEAN'),14);suffix.enabled=false;
 var reuse=check(p,'Use current shot / selected layer name',true);
 var preview=p.add('statictext',undefined,'');
 var increment=check(p,'Auto increment shot',true), trim=check(p,'Trim inner comp + outer layer to shot',true), attrs=check(p,'Move all attributes',true), individual=check(p,'Precomp individually (bottom to top)',false), autoMove=check(p,'Auto move auxiliary precomps',load('auxMove','true')==='true');
 var auxRow=row(p);auxRow.add('statictext',undefined,'Precomp folder');var auxFolder=auxRow.add('dropdownlist',undefined,['01-PRECOMP (Auto)']);auxFolder.preferredSize.width=200;auxFolder.selection=0;
 var shotSub=check(p,'Create matching SHOT folder',load('shotSub','true')==='true');
 autoMove.onClick=function(){save('auxMove',autoMove.value);};shotSub.onClick=function(){save('shotSub',shotSub.value);};
 auxFolder.helpTip='Choose an existing destination or use automatic 01-PRECOMP. Refresh in Folders tab.';
 var renderAuto=check(p,'Auto SHOT folder: 02-RENDER-COMP',true);
 renderAuto.helpTip='Version shots go to 02-RENDER-COMP. Create it if missing.';
 var offline=check(p,'Include offline reference (Version mode)',true);
 var offlineVisible=check(p,'Show offline inside precomp',false);
 var offlineRow=row(p), offlineLabel=offlineRow.add('statictext',undefined,'Offline: Layer 1 (default)'), pickOffline=offlineRow.add('button',undefined,'Set');
 var offlineLayer=null, offlineComp=null;
 function findLayer(c,id){for(var k=1;k<=c.numLayers;k++){var l=c.layer(k);if(l.id===id)return l;}throw Error("Layer no longer exists. Set offline again.");}
 function offlineFor(c){return offlineComp===c.id&&offlineLayer!==null?findLayer(c,offlineLayer):c.layer(1);}
 function findOuter(c,id){for(var k=1;k<=c.numLayers;k++){var l=c.layer(k);if(l instanceof AVLayer&&l.source&&l.source.id===id)return l;}throw Error("New precomp layer not found.");}
 pickOffline.onClick=function(){try{var c=comp(), a=c.selectedLayers;if(a.length!==1||!(a[0] instanceof AVLayer)||!a[0].source)throw Error('Select one offline footage layer first.');offlineLayer=a[0].id;offlineComp=c.id;offlineLabel.text='Offline: '+a[0].name;}catch(e){alert(e.message);}};
 var resetOffline=p.add('button',undefined,'Reset offline to Layer 1');resetOffline.onClick=function(){offlineLayer=null;offlineComp=null;offlineLabel.text='Offline: Layer 1 (default)';};
 function getOffline(c,a){if(!offline.value||mode.selection.index!==0)return null;var r=offlineFor(c);if(!(r instanceof AVLayer)||!r.source||!(r.source instanceof FootageItem)||!r.hasVideo)throw Error('Offline must be a video footage layer. Select it and click Set.');if(r.parent||r.hasTrackMatte)throw Error('Offline reference must not depend on a parent or track matte.');for(var i=0;i<a.length;i++){if(a[i]===r||a[i].index===r.index)throw Error('Do not select the original offline layer when precomposing.');if(a[i].inPoint<r.inPoint-0.00001||a[i].outPoint>r.outPoint+0.00001)throw Error('Offline does not cover the selected shot range.');}return r;}
 var rangeRow=row(p);rangeRow.add('statictext',undefined,'Trim range');var rangeMode=rangeRow.add('dropdownlist',undefined,['Selected In / Out','Work Area','Selected overlap']);rangeMode.selection=0;
 var create=p.add('button',undefined,'+  PRECOMPOSE');create.preferredSize.height=32;
 function number(){if(!/^\d+$/.test(shot.text))throw Error('Shot must be a positive integer.');return Math.max(1,parseInt(shot.text,10));}
 function pad(n){return n<10?'0'+n:String(n);}
 function base(n){return prefix.text+'SHOT'+pad(n);}
 function tail(){var m=mode.selection.index;if(m===0)return 'v'+version.text;if(m===1)return 'MATTE';if(m===2)return 'Precomp';if(m===4)return 'KEY';return suffix.text.replace(/^_+|\s+$/g,'');}
 function selectedBase(c){if(!reuse.value||mode.selection.index===0)return null;c=c||comp(true);var parentMatch=/^(.*?SHOT\d+)(?:_|$)/i.exec(c.name);if(parentMatch)return parentMatch[1];var a=c.selectedLayers,b=null;for(var i=0;i<a.length;i++){var m=/^(.*?SHOT\d+)(?:_|$)/i.exec(a[i].name);if(!m&&a[i] instanceof AVLayer&&a[i].source)m=/^(.*?SHOT\d+)(?:_|$)/i.exec(a[i].source.name);if(m){if(b&&b!==m[1])throw Error('Selected layers belong to different shots.');b=m[1];}}return b;}
 function name(n){return base(n)+'_'+tail();}
 function chosenName(n,c){var b=selectedBase(c)||base(n);return b+'_'+tail();}
 function exists(s){for(var i=1;i<=app.project.numItems;i++)if(app.project.item(i) instanceof CompItem && app.project.item(i).name===s)return true;return false;}
 function next(){var n=number();if(mode.selection.index===0)while(exists(name(n)))n++;return n;}
 function update(){try{preview.text='Preview: '+chosenName(next());}catch(e){preview.text='Preview: '+e.message;}save('prefix',prefix.text);save('shot',shot.text);save('version',version.text);save('suffix',suffix.text);}
 prefix.onChange=shot.onChange=version.onChange=suffix.onChange=update;reuse.onClick=update;mode.onChange=function(){suffix.enabled=mode.selection.index===3;version.enabled=mode.selection.index===0;update();};var previewButton=p.add('button',undefined,'Refresh name from current comp');previewButton.onClick=update;
 var m=panel('Remap');
 var engine=field(m,'Engine folder',load('engine',''),25);
 var browse=m.add('button',undefined,'Choose engine folder');browse.onClick=function(){var f=Folder.selectDialog('Choose extracted NEXFX_v2 folder');if(f){engine.text=f.fsName;save('engine',engine.text);}};
 var threshold=field(m,'Low score warning','0.85',6);
 var matchButton=m.add('button',undefined,'ANALYZE & APPLY TIME REMAP');
 function quote(s){return '"'+s.replace(/"/g,'')+'"';}
 function jsonString(s){return '"'+s.replace(/\\/g,'\\\\').replace(/"/g,'\\"').replace(/\r/g,'\\r').replace(/\n/g,'\\n')+'"';}
 function footage(l){if(!(l instanceof AVLayer)||!(l.source instanceof FootageItem)||!l.source.file||!l.hasVideo)throw Error('Select a file-backed video layer.');return l.source.file.fsName;}
 matchButton.onClick=function(){try{
 var c=comp(),a=layers(c);if(a.length!==1)throw Error('Select exactly one source video layer.');var l=a[0],r=offlineFor(c);
 if(l.index===r.index)throw Error('Select source, not offline.');if(r.timeRemapEnabled||r.stretch!==100)throw Error('Offline layer must play normally at 100% speed.');
 if(!l.canSetTimeRemapEnabled)throw Error('Source cannot be time remapped.');if(l.stretch!==100)throw Error('Set source stretch to 100% first.');
 var src=footage(l),off=footage(r),lo=l.inPoint,hi=l.outPoint,fd=c.frameDuration,times=[],ct=[];
 if(lo<r.inPoint-0.00001||hi>r.outPoint+0.00001)throw Error('Offline does not cover source layer range.');
 if(l.timeRemapEnabled&&!confirm('Replace existing Time Remap keys?'))return;
 var limit=Number(threshold.text);if(isNaN(limit)||limit<0||limit>1)throw Error('Score threshold must be 0 to 1.');
 for(var t=lo;t<hi-0.000001;t+=fd){ct.push(t);times.push(t-r.startTime);}
 if(!ct.length)throw Error('Empty shot.');
 var root=new Folder(engine.text),py=new File(root.fsName+'/.venv/Scripts/python.exe'),script=new File(root.fsName+'/match.py');if(!py.exists||!script.exists)throw Error('Run SETUP.bat and select engine folder.');
 var dir=new Folder(Folder.temp.fsName+'/NEXFX_'+(new Date().getTime()));if(!dir.create())throw Error('Cannot create temp folder.');
 var req=new File(dir.fsName+'/request.json'),res=new File(dir.fsName+'/result.json');req.encoding='UTF-8';if(!req.open('w'))throw Error('Cannot write request.');req.write('{"offline":'+jsonString(off)+',"source":'+jsonString(src)+',"times":['+times.join(',')+']}');req.close();
 status.text='Analyzing... AE may be busy';w.update();
 var log=system.callSystem('cmd.exe /d /s /c "'+quote(py.fsName)+' '+quote(script.fsName)+' '+quote(req.fsName)+' '+quote(res.fsName)+'"');
 if(!res.exists)throw Error('Engine failed: '+log);res.encoding='UTF-8';res.open('r');var raw=res.read();res.close();
 // Engine output is local JSON; validate before parsing in legacy ExtendScript.
 if(!/^[\],:{}\s]*$/.test(raw.replace(/\\["\\\/bfnrtu]/g,'@').replace(/"[^"\\\n\r]*"|true|false|null|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?/g,']').replace(/(?:^|:|,)(?:\s*\[)+/g,'')))throw Error('Invalid engine response.');
 var out=eval('('+raw+')');if(out.error)throw Error(out.error);if(!out.frames||out.frames.length!==ct.length)throw Error('Incomplete frame match.');
 var low=0;for(var i=0;i<ct.length;i++){if(!isFinite(out.frames[i][0])||out.frames[i][0]<0||out.frames[i][0]>=l.source.duration+0.00001)throw Error('Invalid source time.');if(out.frames[i][1]<limit)low++;}
 if(!confirm('Matched '+ct.length+' frames. Low similarity: '+low+'. Apply keys?'))return;
 run('Auto Time Remap',function(){l.timeRemapEnabled=true;var prop=l.property('ADBE Time Remapping');for(var k=prop.numKeys;k>=1;k--)prop.removeKey(k);var vals=[];for(var i=0;i<ct.length;i++)vals.push(out.frames[i][0]);prop.setValuesAtTimes(ct,vals);for(i=1;i<=prop.numKeys;i++)prop.setInterpolationTypeAtKey(i,KeyframeInterpolationType.LINEAR,KeyframeInterpolationType.LINEAR);l.inPoint=lo;l.outPoint=hi;});
 req.remove();res.remove();dir.remove();
 }catch(e){alert(e.message);status.text='Match failed';}};
 var diff=m.add('button',undefined,'ADD DIFFERENCE CHECK (copy offline)');diff.onClick=function(){run('Difference check',function(){var c=comp(),a=layers(c);if(a.length!==1)throw Error('Select one source layer.');var l=a[0],r=offlineFor(c);if(l.index===r.index)throw Error('Select source, not offline.');footage(r);if(l.inPoint<r.inPoint||l.outPoint>r.outPoint)throw Error('Offline does not cover shot.');var d=r.duplicate();d.locked=false;d.moveBefore(l);d.name='NEXFX DIFFERENCE';d.inPoint=l.inPoint;d.outPoint=l.outPoint;d.enabled=true;if(d.solo)d.solo=false;if(d.hasAudio)d.audioEnabled=false;d.blendingMode=BlendingMode.DIFFERENCE;});};
 var s=panel('Sequence');var g=row(s);g.add('statictext',undefined,'Direction');var direction=g.add('dropdownlist',undefined,['Bottom to Top','Top to Bottom']);direction.selection=0;
 g=row(s);g.add('statictext',undefined,'Start');var start=g.add('dropdownlist',undefined,['Keep first layer','Current time','Comp start']);start.selection=0;
 var gap=field(s,'Gap (frames)','0',7);var extend=check(s,'Extend composition if needed',true);var stair=s.add('button',undefined,'APPLY STAIRCASE');
 var o=panel('Folders');var folders=o.add('dropdownlist');folders.preferredSize.width=270;var folderRefs=[];
 function path(f){var a=[];while(f&&f.id!==app.project.rootFolder.id){a.unshift(f.name);f=f.parentFolder;}return a.join(' / ');}
 function refresh(){
  var wanted=load('folder','');
  var root=app.project.rootFolder, a=[], labels=[], sel=0;
  for(var i=1;i<=app.project.numItems;i++){var f=app.project.item(i);if(f instanceof FolderItem)a.push({id:f.id,label:path(f)});}
  a.sort(function(x,y){var u=x.label.toLowerCase(),v=y.label.toLowerCase();return u<v?-1:u>v?1:0;});
  folders.onChange=null;
  try{folders.removeAll();folderRefs=[0];folders.add('item','[Project Root]');for(i=0;i<a.length;i++){folderRefs.push(a[i].id);folders.add('item',a[i].label);if(a[i].label===wanted)sel=i+1;}folders.selection=sel;}
  finally{folders.onChange=folderChanged;}
  auxFolder.onChange=null;auxFolder.removeAll();auxFolder.add('item','01-PRECOMP (Auto)');auxRefs=[0];var auxSel=0,auxWanted=load('auxFolder','');for(i=0;i<a.length;i++){auxRefs.push(a[i].id);auxFolder.add('item',a[i].label);if(a[i].label===auxWanted)auxSel=i+1;}auxFolder.selection=auxSel;auxFolder.onChange=function(){var k=auxFolder.selection.index;save('auxFolder',k?path(folderById(auxRefs[k])):'');};
 }
 function folderChanged(){save('folder',path(target()));}
 function folderById(id){if(!id)return app.project.rootFolder;for(var i=1;i<=app.project.numItems;i++){var f=app.project.item(i);if(f instanceof FolderItem&&f.id===id)return f;}throw Error('Folder no longer exists. Click Refresh.');}

 var auxRefs=[0];
 function childFolder(parent,n){var hit=null;for(var i=1;i<=parent.numItems;i++){var f=parent.item(i);if(f instanceof FolderItem&&f.name===n){if(hit)throw Error('Duplicate folder: '+n);hit=f;}}return hit;}
 function auxiliaryRoot(c){var k=auxFolder.selection?auxFolder.selection.index:0;if(k)return folderById(auxRefs[k]);var parent=c.parentFolder;while(parent&&parent.id!==app.project.rootFolder.id){var sibling=childFolder(parent,'01-PRECOMP');if(sibling)return sibling;parent=parent.parentFolder;}var hit=null;for(var i=1;i<=app.project.numItems;i++){var f=app.project.item(i);if(f instanceof FolderItem&&f.name==='01-PRECOMP'){if(hit)throw Error('Multiple 01-PRECOMP folders. Choose destination explicitly.');hit=f;}}if(hit)return hit;var r=renderFolder();var dest=app.project.items.addFolder('01-PRECOMP');dest.parentFolder=r.parentFolder;return dest;}
 function auxiliaryDestination(c,nm){var root=auxiliaryRoot(c);if(!shotSub.value)return root;var b=/^(.*?SHOT\d+)(?:_|$)/i.exec(nm);if(!b)throw Error('Cannot identify shot folder name.');var v=/^(.*?SHOT\d+)_v([^_]+)$/i.exec(c.name);var folderName=v&&v[1].toLowerCase()===b[1].toLowerCase()?c.name:b[1]+'_v'+version.text;var f=childFolder(root,folderName);if(!f){f=app.project.items.addFolder(folderName);f.parentFolder=root;}return f;}
 function renderFolder(){
  var found=null, count=0;
  for(var i=1;i<=app.project.numItems;i++){
   var f=app.project.item(i);
   if(f instanceof FolderItem && f.name==='02-RENDER-COMP'){
    if(f.parentFolder===app.project.rootFolder)return f;
    found=f;count++;
   }
  }
  if(count===1)return found;
  if(count>1)throw Error('Multiple 02-RENDER-COMP folders. Keep one or create a root-level folder.');
  return app.project.items.addFolder('02-RENDER-COMP');
 }
 function target(){return folderById(folderRefs[folders.selection?folders.selection.index:0]);}
 folders.onChange=folderChanged;
 var move=o.add('button',undefined,'MOVE SELECTED PROJECT ITEMS');g=row(o);var newFolder=g.add('button',undefined,'+ New Folder'), ref=g.add('button',undefined,'Refresh');
 function moveItems(dest){var a=app.project.selection.slice(0);if(!a.length)throw Error('Select items in the Project panel.');for(var i=0;i<a.length;i++){var f=dest;while(f){if(f===a[i])throw Error('Cannot move a folder into itself or its child.');if(f===app.project.rootFolder)break;f=f.parentFolder;}}for(i=0;i<a.length;i++)a[i].parentFolder=dest;refresh();}
 move.onClick=function(){run('Move project items',function(){moveItems(target());});};ref.onClick=refresh;
 newFolder.onClick=function(){var n=prompt('New folder name','PRECOMP');if(n)run('Create folder',function(){var f=app.project.items.addFolder(n);f.parentFolder=target();refresh();for(var i=0;i<folderRefs.length;i++)if(folderRefs[i]===f.id)folders.selection=i;save('folder',path(f));});};
 var q=panel('Quick move');
 for(var j=0;j<6;j++){(function(k){var r=row(q), key='quick'+k, b=r.add('button',undefined,load(key,['FOOTAGE','PRECOMP','ASSETS','RENDER','CUSTOM1','CUSTOM2'][k]));b.preferredSize.width=220;var set=r.add('button',undefined,'Set');set.onClick=function(){var f=target();save(key,path(f)||'[Project Root]');b.text=load(key,'');};b.onClick=function(){run('Quick move',function(){refresh();var n=b.text;for(var i=0;i<folderRefs.length;i++)if(path(folderById(folderRefs[i]))===n||(i===0&&n==='[Project Root]')){moveItems(folderById(folderRefs[i]));return;}throw Error('Choose a folder and click Set first.');});};})(j);}
 create.helpTip='Create shot using selected layer In/Out or Work Area. Offline original is preserved.';stair.helpTip='Sequence selected layers end to start.';matchButton.helpTip='Match source frames to offline using local engine.';move.helpTip='Move selected Project items, not disk files.';
 var status=w.add('statictext',undefined,'Ready');
 function pre(c,a,reference,dest){var ids=[],lo=Infinity,hi=-Infinity;for(var i=0;i<a.length;i++){ids.push(a[i].index);lo=Math.min(lo,a[i].inPoint);hi=Math.max(hi,a[i].outPoint);}ids.sort(function(x,y){return x-y;});if(rangeMode.selection.index===1){lo=c.workAreaStart;hi=lo+c.workAreaDuration;}else if(rangeMode.selection.index===2){lo=-Infinity;hi=Infinity;for(var z=0;z<a.length;z++){lo=Math.max(lo,a[z].inPoint);hi=Math.min(hi,a[z].outPoint);}} var fd=c.frameDuration;var maxFrame=Math.round(c.duration/fd);var loFrame=Math.max(0,Math.round(lo/fd));var hiFrame=Math.min(maxFrame,Math.round(hi/fd));if(hiFrame<=loFrame)throw Error("Selected range has no frames inside the parent comp.");lo=loFrame*fd;hi=hiFrame===maxFrame?c.duration:hiFrame*fd;var n=next();var nm=chosenName(n,c);if(exists(nm))throw Error('Name already exists: '+nm+'. Choose another suffix or shot.');var exact=(mode.selection.index===0||trim.value||reference);if(exact&&reference&&(lo<reference.inPoint-0.00001||hi>reference.outPoint+0.00001))throw Error('Offline does not cover trim range.');if(exact&&!attrs.value&&ids.length===1)throw Error("Enable Move all attributes for exact shot trim.");if(exact&&(hi<=lo))throw Error("Shot range must be inside the parent comp.");var refId=reference?reference.id:null;var pc=c.layers.precompose(ids,nm,attrs.value||ids.length>1);var pcId=pc.id;var outer=null;for(i=1;i<=c.numLayers;i++)if(c.layer(i) instanceof AVLayer && c.layer(i).source && c.layer(i).source.id===pc.id){outer=c.layer(i);break;}
 // Keep internal time origin intact; trim the visible outer layer without shifting source animation.
 if(!outer)throw Error("Cannot locate new precomp layer.");
 if(refId!==null){
  reference=findLayer(c,refId);
  // Native precompose retains the parent composition time origin in this workflow.
  // Copy only; never trim, disable, or remove the original offline layer.
  reference.copyToComp(pc);
  pc=app.project.itemByID(pcId);var copy=pc.layer(1);copy.locked=false;
  copy.name='OFFLINE - '+reference.name;
  copy.inPoint=lo;copy.outPoint=hi;
  copy.blendingMode=BlendingMode.NORMAL;
  if(copy.enabled&&copy.solo)copy.solo=false;
  if(copy.hasAudio)copy.audioEnabled=false;
  copy.enabled=offlineVisible.value;copy.locked=true;
 }

 if(exact){
  pc=app.project.itemByID(pcId);
  // Rebase the internal timeline to zero while preserving source offsets and keyframes.
  var frameCount=Math.round((hi-lo)/fd);
  var len=frameCount*fd;
  for(var j=1;j<=pc.numLayers;j++){
   var child=pc.layer(j), wasLocked=child.locked;
   child.locked=false;
   try{var ci=child.inPoint,co=child.outPoint;child.startTime=child.startTime-lo;var ni=Math.max(0,ci-lo),no=Math.min(len,co-lo);if(no>ni){child.inPoint=ni;child.outPoint=no;}}finally{child.locked=wasLocked;}
  }
  pc.duration=len;
  pc.displayStartTime=0;
  outer=findOuter(c,pcId);outer.startTime=lo;outer.outPoint=hi;outer.inPoint=lo;
  // Work area is optional: AE may reject the exact upper bound due to floating point.
  // Never let a work-area error interrupt the actual shot trim.
  try {
   pc.workAreaStart=0;
   var available=pc.duration-pc.workAreaStart;
   try {pc.workAreaDuration=available;} catch(waError) {
    if(available>fd+0.000001) pc.workAreaDuration=available-0.000001;
   }
  } catch(ignoredWorkAreaError) {}
  // Reapply after all duration changes; verify actual AE values.
  if(Math.abs(pc.duration-len)>fd/10||Math.abs(outer.inPoint-lo)>fd/10||Math.abs(outer.outPoint-hi)>fd/10)throw Error('AE trim verification failed. Undo and retry. Expected '+Math.round(len/fd)+' frames.');
 }
 if(mode.selection.index!==0&&autoMove.value)dest=auxiliaryDestination(c,nm);if(dest)pc.parentFolder=dest;status.text="Shot: "+Math.round((hi-lo)/fd)+" frames";if(increment.value&&mode.selection.index===0)shot.text=pad(n+1);return outer;}
 create.onClick=function(){run('Precompose',function(){var c=comp(),a=layers(c);preview.text='Preview: '+chosenName(next(),c);if(!tail()||(mode.selection.index===0&&!version.text))throw Error('Enter a suffix.');number();var reference=getOffline(c,a);if(individual.value&&rangeMode.selection.index===1)throw Error('Work Area trim requires grouped precomp.');if(reference&&!attrs.value)throw Error('Enable Move all attributes when including offline.');if(individual.value&&mode.selection.index!==0&&a.length>1)throw Error('For suffix mode, select one shot at a time or disable Precomp individually.');var dest=(mode.selection.index===0&&renderAuto.value)?renderFolder():(mode.selection.index===0&&autoMove.value?target():null);if(individual.value){a.sort(function(x,y){return y.index-x.index;});var batch=[],rid=reference?reference.id:null;for(var i=0;i<a.length;i++)batch.push(a[i].id);for(i=0;i<batch.length;i++)pre(c,[findLayer(c,batch[i])],rid===null?null:findLayer(c,rid),dest);}else pre(c,a,reference,dest);try{refresh();}catch(uiError){alert("Precomp created. Folder UI refresh failed: "+uiError.message+" (line "+uiError.line+").");}update();});};
 stair.onClick=function(){run('Staircase',function(){var c=comp(),a=layers(c),f=c.frameDuration;if(!/^-?\d+$/.test(gap.text))throw Error('Gap must be an integer in frames.');var offset=parseInt(gap.text,10)*f;a.sort(function(x,y){return direction.selection.index===0?y.index-x.index:x.index-y.index;});var t=start.selection.index===0?a[0].inPoint:start.selection.index===1?c.time:0;var plan=[],end=t;for(var i=0;i<a.length;i++){var d=a[i].outPoint-a[i].inPoint;plan.push(t);end=Math.max(end,t+d);t+=d+offset;}if(end>c.duration+0.000001){if(!extend.value)throw Error('Sequence exceeds composition duration. Enable Extend composition.');if(end>10800)throw Error('Sequence exceeds AE duration limit.');c.duration=Math.ceil(end/f-0.000001)*f;}for(i=0;i<a.length;i++)a[i].startTime+=plan[i]-a[i].inPoint;});};
 tabs.selection=p;refresh();update();w.onResizing=w.onResize=function(){this.layout.resize();};w.layout.layout(true);if(w instanceof Window){w.center();w.show();}
})(this);
