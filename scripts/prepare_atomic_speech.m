function prepare_atomic_speech(atomicFolder, outputFolder)
% Run from the Hearingpedia root in MATLAB with Signal Processing Toolbox.
% Provide a local copy of https://github.com/BetterCI/AtomicSound at
% a23d8ad5649f910c9222380fd50a5bd3973b7797. This wrapper uses only the
% site's CC BY 4.0 FLEURS clips, never the examples in that repository.
if nargin < 2
    outputFolder = fullfile('public','museum','listening');
end
if ~isfolder(outputFolder), mkdir(outputFolder); end
priorPath = path;
priorRng = rng;
restorePath = onCleanup(@() path(priorPath));
restoreRng = onCleanup(@() rng(priorRng));
addpath(atomicFolder,'-begin');
[ok,location] = fileattrib(atomicFolder);
assert(ok && strcmp(which('AtomicSound12'),fullfile(location.Name,'AtomicSound12.m')));
fprintf('MATLAB %s | %s\n',version,which('AtomicSound12'));
% testAtomicSound12 settings. Keep the parameter choices fixed across
% sentences and vary only N. The upstream test script itself uses N=2.
p = struct('num_Ch',32,'fre_range',[80 7990],'bfilt_typ',2, ...
    'pre_emp',1,'rat_pCh',100,'env_cut',200,'tim_typ',4,'jit_max',0, ...
    'max_mod',1,'carr_typ',1);
for name = ["sine","song","restoration"]
    for lang = ["zh","en"]
        stem = name+"-"+lang;
        [x,fs] = audioread(fullfile('public','museum','listening',stem+".wav"));
        assert(fs==16000 && iscolumn(x) && all(isfinite(x)));
        for keep = [1 3 6]
            p.max_Ch_num = keep;
            rng(287,'twister');
            [y,channels] = AtomicSound12(x,fs,p);
            assert(isequal(size(y),size(x)) && all(isfinite(y)) && rms(y)>0);
            assert(isequal(size(channels),[32 length(x)]) && all(isfinite(channels),'all'));
            combined = sum(channels,1)';
            assert(max(abs(y - combined*(rms(x)/rms(combined)))) < 1e-8);
            assert(abs(rms(y)-rms(x)) < 1e-8);
            % Leave headroom for PCM16. The player applies the same 8 ms
            % ramps and gain limits to all the comparison signals.
            out = fullfile(outputFolder,stem+"-atomic-"+keep+".wav");
            scaled = y*(.82/max(abs(y)));
            audiowrite(out,scaled,fs,'BitsPerSample',16);
            decoded = audioread(out);
            assert(max(abs(decoded-scaled))<=1/32768+1e-9);
            fprintf('%s  %d/32  samples=%d  peak=%.5f  rms=%.5f\n',stem,keep,length(y),max(abs(decoded)),rms(decoded));
        end
    end
end
end
