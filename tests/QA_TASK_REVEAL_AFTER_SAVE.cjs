'use strict';
/* Regression guard: after saving a task, the app must land the user on that task.
   The inline task editors replace the row text with inputs/selects, so the old
   text-node search could never find the saved row: the court folder opened but the
   page stayed at the top, thousands of pixels away, and the task looked unsaved. */
const fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'..');
const renderer=fs.readFileSync(path.join(root,'src/js/renderer.js'),'utf8');
const checks=[];const check=(name,fn)=>{try{if(!fn())throw new Error('assertion failed');checks.push({name,ok:true});}catch(e){checks.push({name,ok:false,error:e.message});}};
const revealStart=renderer.indexOf('function __mkRevealNewTask(){');
const reveal=revealStart<0?'':renderer.slice(revealStart,renderer.indexOf('\n}\n',revealStart));
check('task rows carry their task id',()=>renderer.includes('data-task-id="${esc(String(x._id))}"'));
check('the saved task is located by id before any text search',()=>reveal.includes('tr[data-task-id="')&&reveal.indexOf('tr[data-task-id="')<reveal.indexOf('createTreeWalker'));
check('the reveal opens the court folder that holds the row',()=>reveal.includes("closest('details.task-folder')")&&reveal.includes('folder.open=true'));
check('the reveal falls back to an absolute scroll when scrollIntoView leaves the row off-screen',()=>reveal.includes('window.scrollTo(0,target)')&&reveal.includes('inView'));
check('the reveal is called for id-only saves as well',()=>renderer.includes('if(window.__mkFocusTask||window.__mkFocusTaskId)setTimeout(__mkRevealNewTask,0)'));
check('create and edit both record the saved task id',()=>renderer.includes('window.__mkFocusTaskId=String(obj._id||\'\')')&&renderer.includes('window.__mkFocusTaskId=String(updatedTask._id||\'\')'));
check('the court folder key is normalised the same way when grouping and when opening',()=>renderer.includes('function mkTaskCourtKeyV2(court){')&&renderer.includes('window.__mkOpenTaskFolder=mkTaskCourtKeyV2(obj.court)')&&renderer.includes('const k=mkTaskCourtKeyV2(x.court)'));
const failed=checks.filter(x=>!x.ok);console.log(JSON.stringify({passed:checks.length-failed.length,total:checks.length,checks},null,2));if(failed.length)process.exit(1);
