const {PythonShell} = require('python-shell');
let pyshell = null;

function startPython(){
    if(pyshell){
        return;
    }

    pyshell = new PythonShell('audio_capture.py');

    pyshell.on('message', (message) => {
        console.log('Python: ', message);
    })

    pyshell.end((err) => {
        if(err) console.error(err);
        pyshell = null;
    })
}