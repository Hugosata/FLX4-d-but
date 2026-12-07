/* Premier Mix — contenu pédagogique.
   Chaque étape : t = titre, c = commandes à allumer sur le dessin, d = consignes,
   dn = consignes à la place de d quand l'enceinte est branchée sur la prise casque,
   w = pourquoi, x = schéma (blocks | wheel | wave | struct | phrase2). */
window.PM_DATA = (() => {

const LEVELS = [
 {id:0,name:'Premier jour',short:'Niv. 0',goal:'Brancher, comprendre l\'écran et entendre ton premier son.',
  badge:'Premier son',
  steps:[
  {t:'Bienvenue',c:[],d:['Ici, pas besoin de rien savoir. Chaque écran te demande <b>une seule chose</b>, et le bouton à toucher s\'allume en jaune sur le dessin.','Avance à ton rythme : l\'outil se souvient où tu t\'es arrêté.'],w:'Un DJ, c\'est quelqu\'un qui enchaîne des morceaux sans que la musique s\'arrête. C\'est tout ce qu\'on va apprendre, petit à petit.'},
  {t:'Ce que tu as dans les mains',c:['jog1','jog2'],d:['Le FLX4, c\'est une <b>télécommande</b>. Le son vient de l\'ordinateur (ou du téléphone), du logiciel <b>rekordbox</b>.','Côté <b>gauche</b> et côté <b>droit</b> : deux lecteurs de musique. Au <b>milieu</b> : la table de mixage qui les mélange.'],w:'Retiens : gauche = un morceau, droite = un autre morceau, milieu = le mélange.'},
  {t:'Installe rekordbox',c:[],d:['Sur ton ordinateur, télécharge <b>rekordbox</b> sur le site de Pioneer DJ (c\'est gratuit).','Installe-le et crée un compte quand il te le demande.'],w:'Quand le FLX4 est branché, rekordbox débloque ses fonctions de mix sans abonnement.'},
  {t:'Branche le contrôleur',c:[],d:['Un câble <b>USB-C</b> entre le FLX4 et l\'ordinateur. Pas besoin de prise électrique.','Ouvre rekordbox : en haut, choisis le mode <b>PERFORMANCE</b>.'],w:'Si rien ne s\'allume, change de port USB ou de câble (voir l\'onglet Aide).'},
  {t:'Branche le son',c:['master','hpmix'],d:['Enceintes à l\'arrière, dans les prises <b>MASTER</b> (câble rouge et blanc).','Casque dans la prise <b>jack à l\'avant</b>.'],dn:['Ton enceinte va dans la prise <b>casque</b> (jack à l\'avant).','Tourne le bouton <b>MIX</b> du casque <b>à fond vers MASTER</b>. Le bouton <b>LEVEL</b> réglera le volume.'],w:'Avant de brancher : volumes au minimum. Tes oreilles et tes enceintes te diront merci.'},
  {t:'Ajoute tes morceaux',c:[],d:['Glisse des fichiers MP3 ou WAV dans la fenêtre de rekordbox (ou connecte un service de streaming compatible).','Rekordbox les <b>analyse</b> : une barre de progression apparaît.'],w:'L\'analyse trouve la vitesse (BPM) et la tonalité (clé) de chaque morceau. Tu peux aussi les déposer dans l\'onglet Bibliothèque de cet outil.'},
  {t:'Lis l\'écran',c:[],d:['À côté de chaque titre : <b>BPM</b> (la vitesse, par exemple 124) et <b>Key</b> (la clé, par exemple 8A).','En haut : les <b>formes d\'onde</b>, le dessin du son. Les gros pics, ce sont les « boum ».'],x:'wave',w:'Tu n\'as pas besoin de tout comprendre maintenant : BPM et formes d\'onde suffisent.'},
  {t:'Mets tout au milieu',c:['hi1','mid1','low1','hi2','mid2','low2','cfx1','cfx2','xf'],d:['Tourne tous ces boutons pour que leur trait pointe <b>vers le haut</b>.','Crossfader (en bas) <b>au milieu</b>. Les deux faders <b>en bas</b>.'],w:'C\'est la position de départ. On y revient à chaque fois.'},
  {t:'Ton premier son',c:['browse','load1','fader1','play1'],d:['Tourne la <b>molette</b> pour choisir un morceau, appuie sur <b>LOAD gauche</b>.','Monte le <b>fader gauche</b>, puis appuie sur <b>PLAY gauche</b>.'],w:'Si tu n\'entends rien : vérifie le MASTER (ou LEVEL du casque) et le fader.'},
  {t:'Le bon volume',c:['trim1','master'],d:['Tourne <b>TRIM gauche</b> : la barre de son à l\'écran reste <b>verte ou orange</b>, jamais rouge.','<b>MASTER</b> règle le volume général.'],dn:['Tourne <b>TRIM gauche</b> : la barre de son à l\'écran reste <b>verte ou orange</b>, jamais rouge.','<b>LEVEL</b> du casque règle le volume de ton enceinte.'],w:'Rouge = son qui grésille et qui abîme le matériel.',fin:true}
 ],
 test:['Le FLX4 est reconnu par rekordbox','J\'ai fait jouer un morceau sur la gauche','Le son reste dans le vert/orange']},

 {id:1,name:'Débutant',short:'Niv. 1',goal:'Compter la musique et réussir ta première transition.',badge:'Première transition',
  steps:[
  {t:'Écoute et compte',c:[],d:['Tape du pied sur chaque « boum ». Compte <b>1-2-3-4</b>, huit fois de suite.','Les changements (voix, refrain, gros son) arrivent presque toujours sur le <b>1</b> d\'un nouveau tour de 8.'],x:'blocks',w:'C\'est LE secret : la musique avance par blocs de 32 temps.'},
  {t:'Joue avec CUE',c:['cue1','play1'],d:['Mets en pause sur le premier « boum ». Appuie sur <b>CUE</b> : un repère est posé.','En lecture, <b>CUE</b> te ramène au repère. Maintenu à l\'arrêt, il joue tant que tu tiens.'],w:'Le CUE, c\'est ton point de départ prêt à l\'emploi.'},
  {t:'Les trois boutons de son',c:['hi1','mid1','low1'],d:['<b>LOW</b> = les basses (grosse caisse). <b>MID</b> = voix et mélodies. <b>HI</b> = les aigus (charleston).','Tourne-les un par un pendant que le morceau joue, puis remets-les au milieu.'],w:'Tout à gauche = coupé. C\'est l\'outil n°1 des transitions.'},
  {t:'Prépare le 2e morceau',c:['browse','load2'],d:['Choisis un morceau avec un BPM proche : <b>moins de 3 d\'écart</b> (124 et 126, oui).','<b>LOAD droite</b>. Fader droit <b>en bas</b>.'],w:'L\'onglet « Sons compatibles » te dit lesquels vont ensemble.'},
  {t:'Écoute-le en secret',c:['hp2','hpmix'],d:['Appuie sur le bouton <b>casque droite</b>, lance <b>PLAY droite</b> : toi seul l\'entends.','Règle le volume du casque avec <b>LEVEL</b>.'],dn:['Pas de casque ? Pas grave : tu as préparé ton morceau avant (repère sur le premier « boum »).','Vérifie juste que le <b>fader droit est en bas</b> : le morceau ne sortira pas.'],w:'Le public n\'entend que ce qui passe par les faders.'},
  {t:'Même vitesse',c:['sync2'],d:['Appuie sur <b>BEAT SYNC droite</b>.','À l\'écran, les deux BPM sont maintenant identiques.'],w:'SYNC cale les deux morceaux pour toi. Au niveau 3, tu le feras à la main.'},
  {t:'Coupe les basses du 2e',c:['low2'],d:['<b>LOW droite</b> tout à gauche.'],w:'Deux basses en même temps = bouillie. Toujours une seule à la fois.'},
  {t:'Lance au bon moment',c:['cue2','play2'],d:['<b>CUE droite</b> : le morceau revient au début et attend.','Compte sur le morceau de gauche. Au <b>1 d\'un nouveau bloc</b>, appuie sur <b>PLAY droite</b>.'],x:'blocks',w:'Lancer sur la case jaune rend la transition naturelle.'},
  {t:'Vérifie que c\'est calé',c:[],d:['Écoute : un seul « boum » ? C\'est calé.','À l\'écran, les gros pics des deux formes d\'onde tombent en face.'],dn:['Regarde l\'écran : les gros pics des deux formes d\'onde doivent tomber <b>en face</b>.','Décalé ? Appuie à nouveau sur <b>SYNC droite</b>.'],x:'wave',w:'Ça « galope » ? Relance SYNC.'},
  {t:'Fais-le entrer',c:['fader2'],d:['Monte le <b>fader droit</b> lentement, sur environ 8 tours de « 1-2-3-4 ».'],w:'On entend les deux morceaux, mais une seule basse.'},
  {t:'Échange les basses',c:['low1','low2'],d:['Au début d\'un bloc, en même temps : <b>LOW gauche</b> tout à gauche, <b>LOW droite</b> au milieu.'],w:'Le nouveau morceau prend la place.'},
  {t:'Fais sortir le 1er',c:['fader1'],d:['Descends le <b>fader gauche</b> doucement. Remets ses boutons au milieu.'],w:'Bravo : c\'est ta première vraie transition.'},
  {t:'Recommence dans l\'autre sens',c:['load1'],d:['Charge un nouveau morceau à <b>gauche</b> et refais tout, de droite vers gauche.','Objectif : 10 transitions propres.'],w:'La répétition, c\'est 90 % de l\'apprentissage.',fin:true}
 ],
 test:['5 transitions d\'affilée sans deux basses ensemble','Chaque morceau lancé sur le 1 d\'un bloc','Je sais compter un bloc de 32 temps']},

 {id:2,name:'Intermédiaire',short:'Niv. 2',goal:'Préparer tes morceaux et varier tes transitions.',badge:'Boîte à outils',
  steps:[
  {t:'Les hot cues',c:['pads1','pads2'],d:['Pads en mode <b>HOT CUE</b>. Morceau en pause à un endroit, tape un pad : repère posé. Re-tape : tu y sautes.','Pose-en 4 par morceau : <b>1</b> début, <b>2</b> la voix arrive, <b>3</b> la pause, <b>4</b> la fin.'],w:'SHIFT + pad efface un repère. Même code pour tous tes morceaux.'},
  {t:'Le plan d\'un morceau house',c:[],d:['Presque toutes les house suivent ce plan : intro, groove, pause (break), montée, drop, outro.','Prends les versions <b>extended</b> : intros et fins longues, faites pour mixer.'],x:'struct',w:'L\'onglet Bibliothèque te montre ce plan pour chacun de tes morceaux.'},
  {t:'Lance le suivant à la fin',c:['pads1','play2'],d:['Quand le morceau de gauche passe son repère <b>4</b> (la fin), lance le droit sur son repère <b>1</b>.'],w:'Les repères s\'affichent sur la forme d\'onde : tu vois arriver la fin.'},
  {t:'Transition au filtre',c:['cfx1','fader2'],d:['Tourne <b>CFX gauche</b> lentement vers la droite : le son devient fin et lointain.','En même temps, monte le <b>fader droit</b>. Puis fader gauche en bas, CFX au milieu.'],w:'Très utilisée en house : douce et facile.'},
  {t:'L\'écho pour sortir',c:['fx','fader1','play2'],d:['BEAT FX : choisis <b>ECHO</b>, côté gauche.','Sur le dernier temps d\'un bloc : écho <b>ON</b> et fader gauche en bas d\'un coup. Sur le 1 suivant : PLAY droite.'],w:'Parfait quand deux morceaux sont trop différents pour se mélanger.'},
  {t:'La boucle de secours',c:['loop1'],d:['Le morceau finit trop tôt ? <b>4 BEAT</b> côté gauche : il tourne en rond.','Prépare tranquillement, puis <b>EXIT</b>.'],w:'Ça sauve les transitions mal préparées.'},
  {t:'Les clés qui vont ensemble',c:[],d:['Rekordbox affiche une clé du type <b>8A</b>.','Compatibles : le même, le numéro <b>voisin</b> (7A, 9A) ou l\'autre lettre (8B).'],x:'wheel',w:'Si les clés vont ensemble, les mélodies ne sonnent pas faux.'},
  {t:'Enregistre-toi',c:[],d:['Dans rekordbox, appuie sur <b>REC</b> avant de jouer.','Réécoute le lendemain, sans le contrôleur.'],w:'Tu entendras tout de suite ce qui accroche.'},
  {t:'Mini-set de 8 morceaux',c:['browse'],d:['8 morceaux préparés, <b>du plus lent au plus rapide</b>.','Enchaîne-les sans t\'arrêter, en t\'enregistrant. L\'onglet Set peut les classer pour toi.'],w:'Quand ça passe sans gros raté : niveau 3.',fin:true}
 ],
 test:['Un mix enregistré de 20 minutes sans arrêt','Au moins 3 types de transitions différents','Des hot cues posés sur tous les morceaux du mix']},

 {id:3,name:'Avancé',short:'Niv. 3',goal:'Mixer sans SYNC et faire tomber les drops au bon moment.',badge:'Mains libres',
  steps:[
  {t:'Éteins SYNC',c:['sync1','sync2'],d:['Éteins <b>BEAT SYNC</b> des deux côtés.'],dn:['Sans casque, garde SYNC allumé pour lancer, mais apprends à <b>vérifier et corriger</b> à l\'écran.'],w:'En club, SYNC n\'est pas toujours fiable.'},
  {t:'Même vitesse à la main',c:['tempo2'],d:['Bouge le <b>TEMPO droite</b> doucement jusqu\'à avoir <b>le même BPM</b> à l\'écran.'],w:'Même vitesse ne suffit pas : il faut aussi aligner les « boum ».'},
  {t:'Aligne les « boum »',c:['jog2'],d:['Au casque, si ça fait « ba-boum » : pousse le <b>bord</b> de la jog. Sens horaire = accélère, l\'autre = freine. Petits coups.'],dn:['Regarde les formes d\'onde : si les pics ne sont pas en face, pousse le <b>bord</b> de la jog droite par petits coups, fader droit encore bas.'],x:'wave',w:'Ne touche pas le dessus de la jog : ça fait du scratch.'},
  {t:'Le drop au bon moment',c:['pads2','play2'],d:['Règle d\'or : lance B quand il reste à A <b>autant de mesures que l\'intro de B</b>.','Résultat : A s\'éteint pile quand B explose.'],x:'phrase2',w:'L\'onglet « Mixer 2 sons » calcule ce moment pour toi.'},
  {t:'Échange des médiums',c:['mid1','mid2'],d:['Deux morceaux avec voix : fais entrer B avec <b>MID droite</b> coupé.','Après l\'échange des basses, coupe <b>MID gauche</b> et ouvre <b>MID droite</b>.'],w:'Jamais deux voix ensemble.'},
  {t:'Filtres croisés',c:['cfx1','cfx2'],d:['B entre étouffé : <b>CFX droite</b> vers la gauche.','Ouvre-le petit à petit pendant que <b>CFX gauche</b> part vers la droite.'],w:'La transition préférée en afro house.'},
  {t:'Sauter un passage',c:['pads1'],d:['Pads en mode <b>BEAT JUMP</b> : saute de quelques temps en avant ou en arrière sans décaler le rythme.'],w:'Pour zapper un passage mou ou rattraper un lancement raté.'},
  {t:'Les effets aux pads',c:['pads1'],d:['Mode <b>PAD FX</b> : l\'effet joue <b>tant que tu tiens</b> le pad.','Un roll tenu sur la dernière mesure avant un drop : effet garanti.'],w:'Un effet bien placé vaut mieux que dix éparpillés.'},
  {t:'Construis un set',c:[],d:['Début calme, ça monte par paliers, une respiration, le plus fort, une fin connue.','+1 à +2 BPM tous les 2-3 morceaux, jamais de gros saut.'],w:'L\'onglet Set fait une proposition à partir de ta bibliothèque.',fin:true}
 ],
 test:['5 transitions sans SYNC (ou corrigées à l\'écran sans casque)','Un drop qui tombe pile à la fin du morceau précédent','Un set de 30 min construit sur une courbe d\'énergie']},

 {id:4,name:'Expert',short:'Niv. 4',goal:'Changer de style, créer en direct et jouer devant du monde.',badge:'DJ',
  steps:[
  {t:'House vers rap FR',c:['fx','pads2','play2'],d:['Vitesses trop différentes : on ne mélange pas, on <b>coupe</b>.','Écho sur la house, fader gauche en bas, rap lancé <b>direct au refrain</b> sur un hot cue.'],w:'Le public reconnaît le refrain tout de suite.'},
  {t:'Coupe nette',c:['xf'],d:['Crossfader à gauche, morceau droit prêt sur un repère, fader droit en haut.','Sur le 1 : PLAY droite + crossfader <b>d\'un coup</b> à droite.'],w:'Le classique en rap.'},
  {t:'Double drop',c:['low1','low2','fader2'],d:['Deux morceaux à clés compatibles. Lance B pour que son drop tombe <b>en même temps</b> que celui de A.','Une seule LOW ouverte, MID d\'un des deux baissé.'],w:'Spectaculaire en fin de soirée.'},
  {t:'Corriger une fausse note',c:['pads2'],d:['SHIFT + mode <b>KEY SHIFT</b> : monte ou descend le morceau d\'un demi-ton pour qu\'il aille avec l\'autre.'],w:'Un seul cran, sinon les voix sonnent bizarre.'},
  {t:'Le sampler',c:['pads1'],d:['Mode <b>SAMPLER</b> : des petits sons courts à déclencher.','Glisse tes propres sons dans les cases du sampler de rekordbox.'],w:'À doser : un son tous les quarts d\'heure, pas toutes les minutes.'},
  {t:'Crée ton édit',c:[],d:['Dans l\'onglet <b>Studio</b>, assemble des morceaux de plusieurs titres sur une grille, au même tempo.','Exporte-le en WAV et joue-le comme un morceau.'],w:'Les DJ jouent souvent leurs propres versions.'},
  {t:'Jouer en club',c:[],d:['Exporte ta playlist sur une <b>clé USB</b> depuis rekordbox (mode Export).','Pas de Smart Fader en club : entraîne-toi sans aide.'],w:'Prends deux clés. Toujours.'},
  {t:'Lire la salle',c:[],d:['Regarde les gens, pas l\'écran. Si deux morceaux ne prennent pas, change de direction.','Arrive tôt, écoute le DJ d\'avant, commence dans son ambiance.'],w:'Le meilleur DJ n\'est pas le plus technique : c\'est celui qui fait danser.',fin:true}
 ],
 test:['Un set d\'1 h devant du monde (amis, bar, soirée)','Un passage de style propre (house vers rap ou inverse)','Un double drop ou un édit perso joué en direct']}
];

const NAMES={browse:'Molette BROWSE',load1:'LOAD gauche',load2:'LOAD droite',jog1:'Jog gauche',jog2:'Jog droite',play1:'PLAY gauche',play2:'PLAY droite',cue1:'CUE gauche',cue2:'CUE droite',sync1:'BEAT SYNC gauche',sync2:'BEAT SYNC droite',tempo1:'TEMPO gauche',tempo2:'TEMPO droite',pads1:'Pads gauche',pads2:'Pads droite',loop1:'Boucle gauche',loop2:'Boucle droite',trim1:'TRIM gauche',trim2:'TRIM droite',hi1:'HI gauche',hi2:'HI droite',mid1:'MID gauche',mid2:'MID droite',low1:'LOW gauche',low2:'LOW droite',cfx1:'CFX gauche',cfx2:'CFX droite',hp1:'Casque gauche',hp2:'Casque droite',fader1:'Fader gauche',fader2:'Fader droit',xf:'Crossfader',fx:'BEAT FX',smart:'SMART FADER',master:'MASTER',hpmix:'MIX / LEVEL casque'};

const CONTROL_INFO={
 jog:'Avance ou freine le morceau quand tu pousses le bord. Le dessus fait du scratch.',
 play:'Lance ou met en pause.',cue:'Pose un repère à l\'arrêt, y revient en lecture.',
 sync:'Met le morceau à la même vitesse que l\'autre.',tempo:'Change la vitesse du morceau.',
 pads:'8 boutons à plusieurs modes : hot cues, boucles, sauts, effets, sampler.',
 loop:'Fait tourner un passage en boucle.',trim:'Volume d\'entrée de la voie.',
 hi:'Aigus.',mid:'Voix et mélodies.',low:'Basses et grosse caisse.',cfx:'Filtre : étouffe ou affine le son.',
 hp:'Envoie la voie dans le casque.',fader:'Volume de la voie dans le mix.',xf:'Bascule de gauche à droite.',
 fx:'Effets calés sur le tempo (écho, reverb…).',smart:'Transition assistée.',master:'Volume général.',hpmix:'Réglage du casque.',browse:'Choisir un morceau.',load:'Charger le morceau choisi.'
};

const GLOSSARY=[
 ['BPM','Battements par minute : la vitesse d\'un morceau. House ≈ 120-128, rap ≈ 85-105.'],
 ['Temps','Un « boum » de grosse caisse.'],['Mesure','4 temps. On compte 1-2-3-4.'],
 ['Phrase / bloc','8 mesures, soit 32 temps. Les changements tombent au début d\'une phrase.'],
 ['Intro / outro','Le début et la fin d\'un morceau, souvent juste du rythme : c\'est là qu\'on mixe.'],
 ['Break','La pause au milieu du morceau, souvent sans grosse caisse.'],['Drop','Le moment fort après la montée.'],
 ['Cue','Un repère posé dans le morceau pour le relancer au bon endroit.'],['Hot cue','Repère rangé sur un pad, accessible d\'un seul geste.'],
 ['Caler','Mettre deux morceaux à la même vitesse avec les « boum » alignés.'],['SYNC','Bouton qui cale automatiquement.'],
 ['Jog','La grande roue : avancer, freiner, chercher, scratcher.'],['Fader','Curseur de volume d\'une voie.'],
 ['Crossfader','Curseur horizontal qui passe d\'une voie à l\'autre.'],['EQ','Les boutons HI, MID, LOW qui dosent aigus, médiums et basses.'],
 ['Trim / Gain','Volume d\'entrée d\'une voie, avant le fader.'],['Filtre','Étouffe le son (passe-bas) ou ne garde que les aigus (passe-haut).'],
 ['Échange des basses','Couper la basse de l\'un et ouvrir celle de l\'autre au même moment.'],
 ['Écho out','Sortir un morceau en laissant traîner un écho.'],['Boucle','Un passage qui se répète en rond.'],
 ['Beat jump','Sauter de quelques temps sans décaler le rythme.'],['Clé / Key','La tonalité d\'un morceau. Notée 1A à 12B sur la roue Camelot.'],
 ['Roue Camelot','Système qui dit quelles clés vont ensemble : même numéro, numéro voisin, ou autre lettre.'],
 ['Mix harmonique','Enchaîner des morceaux dont les clés vont ensemble.'],['Forme d\'onde','Le dessin du son à l\'écran.'],
 ['Grille de temps','Les traits que rekordbox pose sur chaque temps. Doit tomber sur les vrais « boum ».'],
 ['Pré-écoute','Écouter le morceau suivant au casque sans que le public l\'entende.'],['Master','La sortie qui va aux enceintes.'],
 ['Extended','Version longue d\'un morceau, faite pour les DJ.'],['Édit','Version d\'un morceau remontée par un DJ.'],
 ['Mashup','Deux morceaux superposés, par exemple la voix de l\'un sur l\'instru de l\'autre.'],['Double drop','Deux drops lancés en même temps.'],
 ['Set','La suite de morceaux que tu joues, du début à la fin.'],['Warm-up','Le début de soirée, calme.'],['Peak time','Le moment le plus fort de la soirée.']
];

const TROUBLE=[
 ['Rekordbox ne voit pas le FLX4',['Change de câble USB-C (certains câbles ne font que charger).','Essaie un autre port USB, sans hub.','Ferme et rouvre rekordbox, contrôleur déjà branché.','Mets à jour rekordbox.']],
 ['Je n\'ai pas de son',['Fader de la voie en haut ? Crossfader au milieu ?','MASTER monté (ou LEVEL du casque si ton enceinte y est branchée) ?','Dans rekordbox, Préférences > Audio : la sortie doit être le DDJ-FLX4.','Enceinte allumée et sur la bonne entrée ?']],
 ['Ça grésille ou ça sature',['Baisse les TRIM jusqu\'à ce que la barre reste verte/orange.','Baisse le volume de l\'ordinateur à fond puis remonte avec le MASTER.','Ferme les autres logiciels qui utilisent le son.']],
 ['Le son coupe ou saute',['Ferme les applis lourdes, branche l\'ordinateur sur secteur.','Dans les préférences audio de rekordbox, augmente la taille du buffer.']],
 ['SYNC est allumé mais ça « galope »',['La grille de temps du morceau est fausse : corrige-la dans rekordbox (le premier trait doit être sur le premier « boum »).','Ré-analyse le morceau.']],
 ['J\'entends le morceau suivant dans l\'enceinte (sans casque)',['Bouton MIX du casque à fond vers MASTER.','Boutons casque des voies éteints.','Fader du morceau suivant tout en bas.']],
 ['Les morceaux sonnent faux ensemble',['Leurs clés ne vont pas ensemble : vérifie avec l\'onglet Sons compatibles.','Fais une transition plus courte, ou à l\'écho.','Niveau 4 : KEY SHIFT d\'un demi-ton.']],
 ['Le BPM affiché est la moitié ou le double',['Normal pour certains morceaux : 64 = 128, 87 = 174.','Corrige-le dans rekordbox (bouton ×2 ou /2 dans l\'édition de grille).']],
 ['Le casque est trop faible',['Monte LEVEL du casque.','Tourne MIX vers CUE pour entendre surtout la pré-écoute.']],
 ['Je ne trouve pas le « 1 »',['Cherche la grosse caisse la plus forte après un changement (arrivée de la voix, du refrain).','Entraîne-toi avec l\'exercice « Anticipe le bloc » de l\'onglet Oreille.']]
];

const CHALLENGES=[
 {lv:1,t:'10 transitions à l\'échange des basses en 20 minutes'},
 {lv:0,t:'Analyse 15 morceaux et trie-les par BPM'},
 {lv:2,t:'3 transitions à l\'écho sur des styles différents'},
 {lv:1,t:'Un mini-mix de 5 morceaux sans t\'arrêter'},
 {lv:2,t:'Pose 4 hot cues sur 20 morceaux'},
 {lv:3,t:'5 transitions sans SYNC (ou corrigées à l\'écran)'},
 {lv:2,t:'Un mix de 6 morceaux qui suivent la roue des clés'},
 {lv:3,t:'Fais tomber 3 drops pile à la fin du morceau d\'avant'},
 {lv:4,t:'Passe de la house au rap FR et reviens, proprement'},
 {lv:3,t:'Enregistre 30 minutes et note 3 choses à améliorer'},
 {lv:4,t:'Crée un édit de 32 mesures dans le Studio et joue-le'},
 {lv:4,t:'Un double drop réussi'}
];

const BADGES=[
 ['niv0','Premier son','Valider le niveau 0'],['niv1','Première transition','Valider le niveau 1'],
 ['niv2','Boîte à outils','Valider le niveau 2'],['niv3','Mains libres','Valider le niveau 3'],['niv4','DJ','Valider le niveau 4'],
 ['lib10','Bibliothèque','Analyser 10 morceaux'],['ear10','Oreille fine','Réussir 10 exercices d\'oreille'],
 ['preview','Curieux','Écouter 5 aperçus de transition'],['set','Programmateur','Préparer un set'],
 ['studio','Producteur','Exporter un morceau du Studio'],['defi','Relevé','Réussir un défi de la semaine'],['decks','Aux platines','Mixer 10 minutes sur les platines virtuelles']
];

/* Catalogue d'idées (BPM approximatifs : à vérifier). */
const CATALOGUE=[
 {s:'French touch',a:'Daft Punk',t:'One More Time',b:123},{s:'French touch',a:'Daft Punk',t:'Around the World',b:121},
 {s:'French touch',a:'Daft Punk',t:'Harder, Better, Faster, Stronger',b:123},{s:'French touch',a:'Stardust',t:'Music Sounds Better With You',b:124},
 {s:'French touch',a:'Modjo',t:'Lady (Hear Me Tonight)',b:126},{s:'House commerciale',a:'Bob Sinclar',t:'World, Hold On',b:127},
 {s:'House commerciale',a:'Bob Sinclar',t:'Love Generation',b:128},{s:'House commerciale',a:'Martin Solveig & Dragonette',t:'Hello',b:128},
 {s:'House commerciale',a:'Kungs vs Cookin\' on 3 Burners',t:'This Girl',b:122},{s:'House commerciale',a:'Robin Schulz',t:'Sugar',b:123},
 {s:'House commerciale',a:'Robin Schulz',t:'Prayer in C (remix)',b:123},{s:'House commerciale',a:'Duke Dumont',t:'Ocean Drive',b:114},
 {s:'House',a:'Duke Dumont ft. A*M*E',t:'Need U (100%)',b:124},{s:'House',a:'Disclosure ft. Sam Smith',t:'Latch',b:122},
 {s:'House',a:'Robin S',t:'Show Me Love',b:120},{s:'House',a:'Eric Prydz',t:'Call On Me',b:126},
 {s:'House',a:'Fedde Le Grand',t:'Put Your Hands Up for Detroit',b:128},{s:'House',a:'Benny Benassi',t:'Satisfaction',b:130},
 {s:'Afro house',a:'Adam Port, Stryv, Keinemusik',t:'Move',b:120},
 {s:'Tech house',a:'FISHER',t:'Losing It',b:125},{s:'Tech house',a:'CamelPhat & Elderbrook',t:'Cola',b:123},
 {s:'EDM',a:'Avicii',t:'Levels',b:126},{s:'EDM',a:'Avicii',t:'Wake Me Up',b:124},{s:'EDM',a:'David Guetta ft. Sia',t:'Titanium',b:126},
 {s:'EDM',a:'Calvin Harris',t:'Feel So Close',b:128},{s:'EDM',a:'Calvin Harris',t:'Summer',b:128},{s:'EDM',a:'Swedish House Mafia',t:'Don\'t You Worry Child',b:129},
 {s:'Rap FR',a:'Gims',t:'Bella',b:103},
 {s:'Rap US',a:'50 Cent',t:'In Da Club',b:90},{s:'Rap US',a:'Snoop Dogg ft. Pharrell',t:'Drop It Like It\'s Hot',b:92},{s:'Rap US',a:'Dr. Dre ft. Snoop Dogg',t:'Still D.R.E.',b:93}
];

/* Techniques de transition, du plus simple au plus avancé. */
const TECH={
 bass:{n:'Échange des basses',lv:1,need:'tempo≤6 %',ctl:['fader2','low1','low2','fader1']},
 filter:{n:'Sortie au filtre',lv:2,need:'tempo≤6 %',ctl:['cfx1','fader2','fader1']},
 echo:{n:'Écho out',lv:2,need:'aucune',ctl:['fx','fader1','play2']},
 cut:{n:'Coupure nette',lv:2,need:'aucune',ctl:['xf','pads2','play2']},
 loop:{n:'Boucle + fondu',lv:2,need:'tempo≤6 %',ctl:['loop1','fader2','low1','low2']},
 mids:{n:'Échange des médiums',lv:3,need:'tempo≤6 %, clés compatibles',ctl:['mid1','mid2','low1','low2']},
 xfilter:{n:'Filtres croisés',lv:3,need:'tempo≤6 %',ctl:['cfx1','cfx2']},
 double:{n:'Double drop',lv:4,need:'tempo≤3 %, clés compatibles',ctl:['low1','low2','fader2']},
 mashup:{n:'Voix sur instru',lv:4,need:'tempo≤6 %, clés compatibles',ctl:['mid1','fader2']}
};

return {LEVELS,NAMES,CONTROL_INFO,GLOSSARY,TROUBLE,CHALLENGES,BADGES,CATALOGUE,TECH};
})();
