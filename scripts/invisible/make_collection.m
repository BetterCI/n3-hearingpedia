function make_collection(task)
% From the repository root after installing the research code listed in docs/invisible.md.
root=pwd;
base=fullfile(root,'artifacts','mcd');
out=fullfile(base,'out');
if ~isfolder(out), mkdir(out); end
prevPath=path;
restore=onCleanup(@()path(prevPath));
restoreFolder=onCleanup(@()cd(root));
prevRng=rng; resetRng=onCleanup(@()rng(prevRng));
cd(out);
rng(341,'twister');
inputFolder=fullfile(root,'public','museum','listening');
disp(task)
switch task
 case 'gauss'
  addpath(fullfile(base,'gauss','Gaussian_Sound_Code_for_Distribution'));
  sounds=generate_gauss_sounds(14,320,13.3,15.3,.5,24000,1);
  for j=1:size(sounds,1)
   store("grain"+j,sounds(j,:),24000);
  end
 case 'quilt'
  addpath(fullfile(base,'quilt','Sound_Quilting_Toolbox'));
  P=struct('audio_sr',20000,'audio_low_lim_Hz',20,'audio_high_lim_Hz',10000,'filt_density',1,'N_audio_channel',30);
  for lang=["zh","en"]
   [s,fs]=audioread(fullfile(base,'pool-'+lang+'.wav'));
   s=resample(s,P.audio_sr,fs);
   for sizeMs=[30 60 120 240 480 960]
    [q,order]=generate_quilt(s,30,sizeMs/30,2.88,P);
    assert(numel(unique(order))==numel(order));
    fprintf('%s %d ms | %d patches | %d samples\n',lang,sizeMs,numel(order),numel(q));
    store("quilt-"+lang+"-"+sizeMs,q,P.audio_sr);
   end
  end
 case 'voice'
  addpath(genpath(fullfile(base,'inharmonic','Sinusoidal_Straight_Toolbox_v1.0')));
  for lang=["zh","en"]
   for id=["sine","restoration"]
    [x,fs]=audioread(fullfile(inputFolder,id+'-'+lang+'.wav'));
    jitter=.3*(2*rand(1,30)-1);
    [harm,inharm]=Straight_excitation_variants_resynthesis(x,fs,jitter,0);
    store("harm-"+lang+"-"+id,harm,fs);
    store("jitter-"+lang+"-"+id,inharm,fs);
   end
  end
 case 'texture'
  addpath(genpath(fullfile(base,'texture','Sound_Texture_Synthesis_Toolbox')));
  copyfile(fullfile(base,'model','Sound_Texture_Synthesis_Toolbox','minimize.m'),out);
  synthesis_parameters_demo;
  rng(351,'twister');
  P.orig_sound_filename='rain.wav';
  P.orig_sound_folder=[out filesep];
  P.output_folder=[out filesep];
  P.display_figures=0;
  P.save_figures=0;
  P.write_spec_match_noise=1;
  P.write_norm_orig=0;
  P.max_orig_dur_s=4;
  P.desired_synth_dur_s=3;
  P.num_it=12;
  P.check_imposition_success=0;
  y=run_synthesis(P);
  store("texture",y,P.audio_sr);
 case 'model'
  addpath(genpath(fullfile(base,'model')));
  P=synthesis_parameters_toy;
  P.n_iter=12;
  P.max_duration_sec=2.5;
  P.audio_sr=16000;
  P.random_seed=129;
  for lang=["zh","en"]
   render_for_museum(P,char("sine-"+lang+".wav"),inputFolder,out);
  end
 case 'impact'
  addpath(fullfile(base,'impact','synthesis_model'));
  addpath(fullfile(base,'reverb','Tools'));
  for material=["metal","glass","wood","ceramic"]
   d=load(fullfile(base,'impact','data','modes_plot',material+'_1_modes.mat'));
   modes=squeeze(d.modes_new(:,1,:));
   noise=reshape(d.modes_noise(1,:,:),1,[]);
   noise(21:end)=max(.003,noise(21:end));
   [ir,~]=synthesize_ir_from_fitted_modes(modes,noise,1);
   y=generate_impact_sound(ir(:)',44100,.01,1e6,1,3,1);
   store("hit-"+material,y,44100);
  end
 case 'reverb'
  addpath(genpath(fullfile(base,'reverb')));
  [ir,~]=hMakeSynth(-40*ones(1,22),linspace(42,100,22),[60 7600],24000,16000,-85,10,'Exp');
  store("room",ir,16000);
end
end
function store(stem,y,fs)
y=double(y(:));
assert(all(isfinite(y))&&std(y)>1e-9);
fprintf('Writing %s, duration %.2f s\n',stem,length(y)/fs);
audiowrite(stem+'.wav',.85*y/max(abs(y)),fs,'BitsPerSample',24);
end
