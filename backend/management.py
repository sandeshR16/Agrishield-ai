"""Agronomic management knowledge base and environmental risk engine."""

from __future__ import annotations

import re
from typing import Any

# Complete mapping for all 38 PlantVillage classes.
# Keys are normalized via _normalize_label() so PlantVillage triple-underscore
# names and human-readable Hugging Face variants resolve cleanly.
_HEALTHY_BASE_CONTROLS = {
    "pathogen_type": "Healthy",
    "symptoms": [
        "No visible lesions, discoloration, or pest feeding damage detected.",
        "Foliage exhibits uniform green coloration and normal leaf structure.",
    ],
    "organic_controls": [
        "Maintain preventive biological health with compost tea or vermicompost soil amendments.",
        "Apply neem oil sparingly only as a preventive measure when pests are observed nearby.",
    ],
    "chemical_controls": [
        "No chemical treatment is required for healthy crops.",
        "Avoid unnecessary pesticide or fungicide sprays to preserve beneficial insects.",
    ],
    "field_care": [
        "Continue routine scouting every 5–7 days for early signs of stress or pests.",
        "Water at the base of plants early in the day to keep foliage dry.",
        "Maintain balanced NPK fertilization and proper plant spacing for airflow.",
    ],
}

DISEASE_KNOWLEDGE_BASE: dict[str, dict[str, Any]] = {
    "apple apple scab": {
        "crop": "Apple",
        "condition": "Apple Scab",
        "pathogen_type": "Fungal",
        "symptoms": [
            "Olive-green to dark brown velvety spots on leaves and fruit.",
            "Distorted, yellowed, or prematurely dropped leaves.",
            "Corky, cracked, scabby lesions on mature apples.",
        ],
        "organic_controls": [
            "Apply wettable sulfur or potassium bicarbonate sprays during wet spring periods.",
            "Use neem oil or Bacillus subtilis biofungicide at early bud break.",
            "Rake and destroy fallen leaves in autumn to eliminate overwintering spores.",
        ],
        "chemical_controls": [
            "Apply protective fungicides such as captan or mancozeb before prolonged rain.",
            "Rotate systemic fungicides (myclobutanil or difenoconazole) to avoid resistance.",
        ],
        "field_care": [
            "Prune the canopy annually to improve airflow and speed leaf drying.",
            "Avoid overhead irrigation late in the day.",
            "Plant scab-resistant apple cultivars where feasible.",
        ],
    },
    "apple black rot": {
        "crop": "Apple",
        "condition": "Black Rot",
        "pathogen_type": "Fungal",
        "symptoms": [
            "Circular purple flecks expanding into tan 'frogeye' leaf spots.",
            "Firm brown-to-black expanding rot with concentric rings on fruit.",
            "Sunken reddish-brown cankers on twigs and branches.",
        ],
        "organic_controls": [
            "Prune out dead wood, mummified fruit, and cankered branches well below infection.",
            "Apply copper-based fungicide or sulfur during early season growth stages.",
        ],
        "chemical_controls": [
            "Apply captan or thiophanate-methyl on a labeled orchard spray schedule.",
            "Use strobilurin fungicides (e.g., trifloxystrobin) during peak risk windows.",
        ],
        "field_care": [
            "Sanitize pruning shears with 70% alcohol between cuts.",
            "Remove fallen mummified fruits from the orchard floor.",
            "Maintain tree vigor with balanced fertilization and proper drainage.",
        ],
    },
    "apple cedar apple rust": {
        "crop": "Apple",
        "condition": "Cedar Apple Rust",
        "pathogen_type": "Fungal",
        "symptoms": [
            "Bright yellow-orange spots on upper leaf surfaces.",
            "Tube-like spore-producing projections on leaf undersides.",
            "Premature defoliation and blemished, deformed fruit.",
        ],
        "organic_controls": [
            "Apply wettable sulfur or fixed copper sprays from pink bud through petal fall.",
            "Remove nearby eastern red cedar/juniper galls within a few hundred meters when practical.",
        ],
        "chemical_controls": [
            "Use myclobutanil, triadimefon, or mancozeb starting at tight cluster stage.",
            "Reapply after heavy rainfall according to product label intervals.",
        ],
        "field_care": [
            "Select rust-resistant apple varieties when establishing new blocks.",
            "Monitor spring rainfall and juniper gall gelatinous horns to time sprays.",
            "Keep canopy open to lower leaf wetness duration.",
        ],
    },
    "apple healthy": {"crop": "Apple", "condition": "Healthy", **_HEALTHY_BASE_CONTROLS},
    "blueberry healthy": {"crop": "Blueberry", "condition": "Healthy", **_HEALTHY_BASE_CONTROLS},
    "cherry including sour powdery mildew": {
        "crop": "Cherry",
        "condition": "Powdery Mildew",
        "pathogen_type": "Fungal",
        "symptoms": [
            "White, dusty fungal coating on young shoots, leaves, and fruit.",
            "Upward curling, puckering, and stunting of new leaves.",
            "Patchy russeting or white residue on developing cherries.",
        ],
        "organic_controls": [
            "Spray potassium bicarbonate, horticultural oil, or wettable sulfur.",
            "Apply Bacillus subtilis-based biofungicides early before dense mildew develops.",
        ],
        "chemical_controls": [
            "Rotate DMI fungicides (myclobutanil) or strobilurins (azoxystrobin) per label.",
            "Avoid sulfur applications during extreme heat to prevent leaf burn.",
        ],
        "field_care": [
            "Prune interior shoots to enhance sunlight penetration and airflow.",
            "Avoid excessive nitrogen fertilizer that produces tender, susceptible growth.",
            "Manage irrigation to keep canopy humidity low.",
        ],
    },
    "cherry including sour healthy": {
        "crop": "Cherry",
        "condition": "Healthy",
        **_HEALTHY_BASE_CONTROLS,
    },
    "corn maize cercospora leaf spot gray leaf spot": {
        "crop": "Corn (Maize)",
        "condition": "Gray Leaf Spot (Cercospora)",
        "pathogen_type": "Fungal",
        "symptoms": [
            "Narrow, rectangular tan-to-gray lesions strictly bordered by leaf veins.",
            "Lesions coalesce into extensive blighting from lower leaves upward.",
            "Reduced photosynthetic area leading to stalk lodging and yield loss.",
        ],
        "organic_controls": [
            "Rotate corn with non-host crops (soybean, legumes) for at least 1–2 seasons.",
            "Apply copper hydroxide or Trichoderma/Bacillus biofungicides at early onset.",
        ],
        "chemical_controls": [
            "Apply strobilurin (azoxystrobin, pyraclostrobin) or triazole fungicides at VT/R1 if threshold is reached.",
            "Mix or rotate modes of action to delay fungicide resistance.",
        ],
        "field_care": [
            "Incorporate or manage infected crop residue after harvest.",
            "Plant hybrids with strong genetic resistance to gray leaf spot.",
            "Scout lower leaves before tasseling, especially in warm, humid weather.",
        ],
    },
    "corn maize common rust": {
        "crop": "Corn (Maize)",
        "condition": "Common Rust",
        "pathogen_type": "Fungal",
        "symptoms": [
            "Cinnamon-brown elongated pustules scattered on both upper and lower leaf surfaces.",
            "Powdery rust spores rub off onto fingers when touched.",
            "Chlorotic halos and leaf death in severe early-season infections.",
        ],
        "organic_controls": [
            "Use sulfur-based dust or neem/potassium bicarbonate sprays for small plots.",
            "Encourage diverse crop rotations and strong soil microbial health.",
        ],
        "chemical_controls": [
            "Apply foliar fungicides (azoxystrobin, propiconazole) if pustules threaten ear leaf before grain fill.",
            "Prioritize sweet corn or seed corn where economic thresholds are lower.",
        ],
        "field_care": [
            "Choose rust-resistant corn hybrids.",
            "Plant earlier to avoid peak late-season spore influx.",
            "Ensure balanced potassium nutrition to support leaf resilience.",
        ],
    },
    "corn maize northern leaf blight": {
        "crop": "Corn (Maize)",
        "condition": "Northern Leaf Blight",
        "pathogen_type": "Fungal",
        "symptoms": [
            "Long, cigar-shaped gray-green to tan lesions (2.5–15 cm) on leaves.",
            "Dark grayish spore mats appear inside lesions during humid periods.",
            "Severe blighting starting on lower leaves and moving up toward the ear.",
        ],
        "organic_controls": [
            "Apply copper-based or Bacillus subtilis biological fungicides preventively.",
            "Rotate out of corn for 1–2 years and decompose infected stubble rapidly.",
        ],
        "chemical_controls": [
            "Apply triazole or strobilurin fungicides (e.g., propiconazole, pyraclostrobin) at early tasseling.",
            "Target sprays when lesions appear on or just below the ear leaf.",
        ],
        "field_care": [
            "Select hybrids rated high for northern corn leaf blight resistance.",
            "Manage crop residue through tillage or residue breakdown where erosion risk allows.",
            "Avoid excessive late-evening overhead irrigation.",
        ],
    },
    "corn maize healthy": {"crop": "Corn (Maize)", "condition": "Healthy", **_HEALTHY_BASE_CONTROLS},
    "grape black rot": {
        "crop": "Grape",
        "condition": "Black Rot",
        "pathogen_type": "Fungal",
        "symptoms": [
            "Small reddish-brown circular leaf spots with dark borders and black fruiting bodies.",
            "Berries turn light brown, shrivel, and dry into hard black mummies.",
            "Dark sunken lesions on shoots and tendrils.",
        ],
        "organic_controls": [
            "Remove all mummified berries and infected canes during winter pruning.",
            "Apply copper fungicide or sulfur sprays from bud break through early fruit set.",
        ],
        "chemical_controls": [
            "Use mancozeb, captan, or myclobutanil from early shoot growth until 4–6 weeks post-bloom.",
            "Alternate fungicide FRAC groups across sprays.",
        ],
        "field_care": [
            "Maintain open canopy trellising and leaf pulling around clusters for airflow.",
            "Control weeds underneath vines to reduce humidity.",
            "Sanitize vineyard floor of overwintering debris.",
        ],
    },
    "grape esca black measles": {
        "crop": "Grape",
        "condition": "Esca (Black Measles)",
        "pathogen_type": "Fungal",
        "symptoms": [
            "Interveinal 'tiger-stripe' yellowing or reddening surrounded by green veins on leaves.",
            "Dark purplish-black speckles ('measles') on ripening grape skins.",
            "Internal spongy white wood decay inside trunks and cordons.",
        ],
        "organic_controls": [
            "Protect fresh pruning wounds with Trichoderma-based biocontrol pastes.",
            "Remove and burn severely affected dead cordons or trunks.",
        ],
        "chemical_controls": [
            "No curative foliar chemical exists; apply wound sealants/registered protectants after pruning.",
            "Follow local viticulture guidelines for trunk-disease management.",
        ],
        "field_care": [
            "Prune late during dry weather to minimize spore entry through wounds.",
            "Disinfect pruning tools between vines showing symptoms.",
            "Avoid water stress through steady drip irrigation.",
        ],
    },
    "grape leaf blight isariopsis leaf spot": {
        "crop": "Grape",
        "condition": "Leaf Blight (Isariopsis Leaf Spot)",
        "pathogen_type": "Fungal",
        "symptoms": [
            "Irregular dark brown to black angular leaf lesions with yellow margins.",
            "Dark velvety fungal growth on leaf undersides during humid conditions.",
            "Early leaf drop reducing fruit sugar accumulation and vine vigor.",
        ],
        "organic_controls": [
            "Spray Bordeaux mixture, copper hydroxide, or neem-based biofungicides.",
            "Collect and destroy fallen infected leaves after harvest.",
        ],
        "chemical_controls": [
            "Apply mancozeb, ziram, or azoxystrobin if disease spreads rapidly.",
            "Respect pre-harvest intervals strictly on wine and table grapes.",
        ],
        "field_care": [
            "Thin dense shoots and improve row orientation for sunlight and airflow.",
            "Irrigate at soil level rather than overhead.",
            "Provide balanced potassium and magnesium nutrition.",
        ],
    },
    "grape healthy": {"crop": "Grape", "condition": "Healthy", **_HEALTHY_BASE_CONTROLS},
    "orange haunglongbing citrus greening": {
        "crop": "Orange (Citrus)",
        "condition": "Huanglongbing (Citrus Greening)",
        "pathogen_type": "Bacterial",
        "symptoms": [
            "Asymmetrical blotchy yellow mottling across leaf blades (not uniform across midrib).",
            "Twig dieback, stunted shoots, and yellow 'dragon' shoots.",
            "Small, lopsided, bitter fruit that stays partially green at the stylar end.",
        ],
        "organic_controls": [
            "Control Asian citrus psyllid vectors using neem oil, insecticidal soap, or release of Tamarixia radiata.",
            "Use certified disease-free nursery stock and reflective mulches for young trees.",
        ],
        "chemical_controls": [
            "No chemical cure exists for infected trees; manage psyllid vectors with registered systemic or foliar insecticides.",
            "Report suspected infections promptly to local agricultural extension authorities.",
        ],
        "field_care": [
            "Remove and destroy confirmed infected trees to protect neighboring citrus groves.",
            "Apply targeted foliar micronutrient sprays (zinc, iron, manganese) only as supportive care while replacing.",
            "Scout young flushes regularly for psyllid nymphs and honeydew.",
        ],
    },
    "peach bacterial spot": {
        "crop": "Peach",
        "condition": "Bacterial Spot",
        "pathogen_type": "Bacterial",
        "symptoms": [
            "Small water-soaked angular leaf spots turning purplish-black; centers fall out creating 'shot-hole' leaves.",
            "Sunken dark cracked lesions on fruit skins.",
            "Shallow spring and summer cankers on twigs.",
        ],
        "organic_controls": [
            "Apply low-rate fixed copper sprays at dormancy and early leaf drop.",
            "Use Bacillus amyloliquefaciens bio-bactericides during mild wet spells.",
        ],
        "chemical_controls": [
            "Apply oxytetracycline or copper compounds per extension-recommended orchard schedules.",
            "Avoid excessive copper on tender foliage to prevent phytotoxicity.",
        ],
        "field_care": [
            "Plant resistant peach cultivars and establish windbreaks to reduce sand-blasting leaf injury.",
            "Avoid excessive nitrogen that stimulates succulent, vulnerable shoots.",
            "Avoid overhead irrigation during warm, windy weather.",
        ],
    },
    "peach healthy": {"crop": "Peach", "condition": "Healthy", **_HEALTHY_BASE_CONTROLS},
    "pepper bell bacterial spot": {
        "crop": "Bell Pepper",
        "condition": "Bacterial Spot",
        "pathogen_type": "Bacterial",
        "symptoms": [
            "Water-soaked circular leaf spots turning brown to black with yellow halos.",
            "Premature defoliation exposing peppers to sunscald.",
            "Raised, warty, scabby dark lesions on fruit.",
        ],
        "organic_controls": [
            "Spray fixed copper combined with Bacillus subtilis preventively.",
            "Use hot-water-treated, certified disease-free seed and organic mulch to limit soil splash.",
        ],
        "chemical_controls": [
            "Apply copper hydroxide tank-mixed with mancozeb (where legally permitted) to manage copper resistance.",
            "Alternate copper bactericides with biological or plant-defense activators (e.g., acibenzolar-S-methyl).",
        ],
        "field_care": [
            "Rotate out of peppers and tomatoes for 2–3 years.",
            "Switch to drip irrigation and avoid working in fields when leaves are wet.",
            "Sanitize stakes, trays, and tools before replanting.",
        ],
    },
    "pepper bell healthy": {"crop": "Bell Pepper", "condition": "Healthy", **_HEALTHY_BASE_CONTROLS},
    "potato early blight": {
        "crop": "Potato",
        "condition": "Early Blight",
        "pathogen_type": "Fungal",
        "symptoms": [
            "Dark brown circular leaf spots with concentric 'target-board' rings.",
            "Yellowing surrounding lesions starting on older, lower leaves.",
            "Dark, sunken, leathery lesions on tubers.",
        ],
        "organic_controls": [
            "Apply copper fungicides, neem oil, or Bacillus subtilis every 7–10 days when wet.",
            "Mulch soil deeply to prevent soil-borne Alternaria spores from splashing onto leaves.",
        ],
        "chemical_controls": [
            "Apply protectants like chlorothalonil or mancozeb at early symptom appearance.",
            "Rotate with azoxystrobin, boscalid, or difenoconazole to prevent resistance.",
        ],
        "field_care": [
            "Maintain adequate nitrogen and potassium nutrition; stressed plants are more susceptible.",
            "Rotate away from solanaceous crops (potato, tomato, eggplant) for 2–3 years.",
            "Destroy volunteer potato plants and cull piles.",
        ],
    },
    "potato late blight": {
        "crop": "Potato",
        "condition": "Late Blight",
        "pathogen_type": "Oomycete",
        "symptoms": [
            "Large, irregular water-soaked pale green to dark brown lesions on leaf tips and margins.",
            "Delicate white downy fungal growth on leaf undersides in high humidity.",
            "Rapid stem collapse and firm reddish-brown dry rot penetrating tubers.",
        ],
        "organic_controls": [
            "Apply preventive copper hydroxide/Bordeaux mixture before cool, wet weather.",
            "Immediately bag and remove infected foliage in small plots to curb explosive spore spread.",
        ],
        "chemical_controls": [
            "Apply oomycete-specific fungicides (mancozeb, chlorothalonil, mandipropamid, or cymoxanil).",
            "Shorten spray intervals during cool, wet weather and notify local extension if widespread.",
        ],
        "field_care": [
            "Use certified blight-free seed tubers and destroy all volunteer potatoes.",
            "Hill soil well over tubers to shield them from washed-down spores.",
            "Wait 2–3 weeks after vine kill before harvesting tubers to prevent storage rot.",
        ],
    },
    "potato healthy": {"crop": "Potato", "condition": "Healthy", **_HEALTHY_BASE_CONTROLS},
    "raspberry healthy": {"crop": "Raspberry", "condition": "Healthy", **_HEALTHY_BASE_CONTROLS},
    "soybean healthy": {"crop": "Soybean", "condition": "Healthy", **_HEALTHY_BASE_CONTROLS},
    "squash powdery mildew": {
        "crop": "Squash",
        "condition": "Powdery Mildew",
        "pathogen_type": "Fungal",
        "symptoms": [
            "White powdery circular patches spreading across upper and lower leaf surfaces.",
            "Yellowing, browning, and premature drying of foliage.",
            "Reduced fruit size, poor flavor, and sunscald exposure.",
        ],
        "organic_controls": [
            "Spray potassium bicarbonate, neem oil, or wettable sulfur every 7 days.",
            "Use diluted horticultural oil or milk-water solution (1:9) on sunny mornings.",
        ],
        "chemical_controls": [
            "Apply chlorothalonil, myclobutanil, or trifloxystrobin rotating FRAC codes.",
            "Ensure thorough coverage of lower leaf surfaces and shaded stems.",
        ],
        "field_care": [
            "Space vines generously to maximize ventilation.",
            "Choose powdery-mildew-resistant squash varieties.",
            "Remove heavily affected old leaves and avoid overhead watering late in the day.",
        ],
    },
    "strawberry leaf scorch": {
        "crop": "Strawberry",
        "condition": "Leaf Scorch",
        "pathogen_type": "Fungal",
        "symptoms": [
            "Numerous irregular dark purple blotches without white centers on upper leaf surfaces.",
            "Blotches merge causing leaf margins to turn brown, curl upward, and look 'scorched'.",
            "Severe infection weakens crowns and lowers berry yields.",
        ],
        "organic_controls": [
            "Renovate strawberry beds after harvest by removing heavily diseased foliage.",
            "Apply fixed copper or Bacillus subtilis biofungicides during moist spring/fall periods.",
        ],
        "chemical_controls": [
            "Use captan, thiram, or strobilurin fungicides (e.g., azoxystrobin) per label instructions.",
            "Begin preventive protection at early spring growth flush.",
        ],
        "field_care": [
            "Maintain wide row spacing and weed control for quick leaf drying.",
            "Use drip irrigation and straw mulch to prevent spore splash.",
            "Avoid excessive nitrogen fertilizer in spring.",
        ],
    },
    "strawberry healthy": {"crop": "Strawberry", "condition": "Healthy", **_HEALTHY_BASE_CONTROLS},
    "tomato bacterial spot": {
        "crop": "Tomato",
        "condition": "Bacterial Spot",
        "pathogen_type": "Bacterial",
        "symptoms": [
            "Small, dark, water-soaked greasy spots on leaves that turn black with yellow halos.",
            "Yellowing and dropping of leaves causing sunscald on exposed fruit.",
            "Small raised, corky brown scabs on green tomatoes.",
        ],
        "organic_controls": [
            "Apply fixed copper plus Bacillus subtilis/amyloliquefaciens preventively.",
            "Mulch beneath plants to stop rain/irrigation splash from soil.",
        ],
        "chemical_controls": [
            "Apply copper hydroxide tank-mixed with mancozeb (where registered) on a 7-day cycle in wet weather.",
            "Consider acibenzolar-S-methyl plant-defense boosters for bacterial spot suppression.",
        ],
        "field_care": [
            "Start with certified pathogen-free seed or transplants.",
            "Stake/prune plants for airflow and avoid handling plants when wet.",
            "Rotate away from tomatoes and peppers for 2–3 years.",
        ],
    },
    "tomato early blight": {
        "crop": "Tomato",
        "condition": "Early Blight",
        "pathogen_type": "Fungal",
        "symptoms": [
            "Dark brown spots with concentric rings ('bullseye' pattern) starting on older lower leaves.",
            "Surrounding leaf tissue yellows and dries prematurely.",
            "Dark sunken leathery spots near the stem end of fruits.",
        ],
        "organic_controls": [
            "Apply neem oil, copper fungicide, or Bacillus subtilis sprays weekly.",
            "Prune bottom 20–30 cm of foliage once plants are established to stop soil splash.",
        ],
        "chemical_controls": [
            "Use chlorothalonil or mancozeb as protectants starting at first signs.",
            "Rotate with azoxystrobin, difenoconazole, or boscalid if disease pressure is high.",
        ],
        "field_care": [
            "Mulch soil thoroughly with straw or plastic.",
            "Stake or cage plants and water only at the root zone.",
            "Remove infected crop residue at season end and rotate crops for 2–3 years.",
        ],
    },
    "tomato late blight": {
        "crop": "Tomato",
        "condition": "Late Blight",
        "pathogen_type": "Oomycete",
        "symptoms": [
            "Large, water-soaked irregular greenish-black blotches on leaves and stems.",
            "Fuzzy white mold ring on leaf undersides during humid mornings.",
            "Firm, greasy, bronze-brown blotches covering green and ripe fruit.",
        ],
        "organic_controls": [
            "Apply copper hydroxide preventively before prolonged cool, wet spells.",
            "Immediately remove and seal infected plants in bags — do not compost.",
        ],
        "chemical_controls": [
            "Apply chlorothalonil, mancozeb, mandipropamid, or fluopicolide at tight intervals.",
            "Act rapidly as late blight can devastate a field within 7–14 days in cool humidity.",
        ],
        "field_care": [
            "Ensure wide spacing and good greenhouse ventilation to eliminate condensation.",
            "Irrigate strictly at the base early in the morning.",
            "Eliminate nearby volunteer tomato and potato plants.",
        ],
    },
    "tomato leaf mold": {
        "crop": "Tomato",
        "condition": "Leaf Mold",
        "pathogen_type": "Fungal",
        "symptoms": [
            "Pale greenish-yellow patches on upper leaf surfaces.",
            "Olive-green to grayish-purple velvety fungal mold directly underneath patches.",
            "Leaves curl, wither, and die from the bottom of the canopy upward.",
        ],
        "organic_controls": [
            "Apply copper-based fungicides, potassium bicarbonate, or Bacillus subtilis.",
            "Increase greenhouse/tunnel airflow and dehumidification immediately.",
        ],
        "chemical_controls": [
            "Apply chlorothalonil, mancozeb, or difenoconazole/azoxystrobin where labeled.",
            "Prioritize thorough coverage of leaf undersides.",
        ],
        "field_care": [
            "Keep relative humidity below 85% via ventilation and heating in protected cultivation.",
            "Space plants properly and prune suckers to prevent dense damp foliage.",
            "Choose leaf-mold-resistant tomato cultivars.",
        ],
    },
    "tomato septoria leaf spot": {
        "crop": "Tomato",
        "condition": "Septoria Leaf Spot",
        "pathogen_type": "Fungal",
        "symptoms": [
            "Numerous small circular spots (2–5 mm) with dark brown borders and tan/gray centers.",
            "Tiny black pepper-like pycnidia specks visible in spot centers.",
            "Rapid yellowing and loss of lower leaves progressing upward.",
        ],
        "organic_controls": [
            "Apply liquid copper fungicide or potassium bicarbonate every 7–10 days.",
            "Strip heavily spotted lower leaves carefully and mulch bare soil.",
        ],
        "chemical_controls": [
            "Apply chlorothalonil or mancozeb protectants on a regular wet-weather schedule.",
            "Rotate with azoxystrobin or difenoconazole to slow resistance buildup.",
        ],
        "field_care": [
            "Avoid overhead watering and do not work among wet vines.",
            "Remove weeds (especially horse nettle/nightshade) that can harbor spores.",
            "Rotate tomatoes out of affected beds for 2–3 years.",
        ],
    },
    "tomato spider mites two spotted spider mite": {
        "crop": "Tomato",
        "condition": "Two-Spotted Spider Mite Infestation",
        "pathogen_type": "Pest (Arachnid)",
        "symptoms": [
            "Fine yellow or pale stippling speckles across upper leaf surfaces.",
            "Delicate silky webbing draped between leaves, petioles, and flowers.",
            "Bronzed, dry, curling leaves under hot, dusty, low-humidity conditions.",
        ],
        "organic_controls": [
            "Spray insecticidal soap, neem oil, or horticultural oil focusing heavily on leaf undersides.",
            "Release predatory mites (Phytoseiulus persimilis) for biological control.",
            "Blast foliage with a firm stream of water to dislodge mites and suppress dust.",
        ],
        "chemical_controls": [
            "Apply selective miticides such as abamectin, spiromesifen, or bifenazate (avoid broad-spectrum pyrethroids that kill predators).",
            "Rotate miticide IRAC modes of action every generation.",
        ],
        "field_care": [
            "Eliminate dusty field margins and maintain consistent irrigation to prevent drought stress.",
            "Inspect leaf undersides regularly with a 10x hand lens.",
            "Remove heavily webbed sentinel plants before populations explode.",
        ],
    },
    "tomato target spot": {
        "crop": "Tomato",
        "condition": "Target Spot",
        "pathogen_type": "Fungal",
        "symptoms": [
            "Small pinpoint water-soaked spots expanding into brown lesions with concentric rings and yellow halos.",
            "Severe lower-canopy blighting progressing toward fruit clusters.",
            "Small dark sunken craters on ripening fruit that may crack.",
        ],
        "organic_controls": [
            "Apply copper hydroxide or Bacillus subtilis biofungicides preventively.",
            "Remove infected fallen leaves and maintain organic mulch cover.",
        ],
        "chemical_controls": [
            "Apply chlorothalonil, mancozeb, or boscalid/pyraclostrobin fungicides per label.",
            "Rotate FRAC groups to prevent Corynespora resistance.",
        ],
        "field_care": [
            "Increase spacing and stake plants to reduce leaf wetness.",
            "Switch to drip irrigation and ventilate high tunnels thoroughly.",
            "Rotate out of solanaceous crops for at least 2 seasons.",
        ],
    },
    "tomato tomato yellow leaf curl virus": {
        "crop": "Tomato",
        "condition": "Tomato Yellow Leaf Curl Virus (TYLCV)",
        "pathogen_type": "Viral",
        "symptoms": [
            "Severe upward curling and cupping of leaflet edges with strong yellowing between veins.",
            "Dramatic stunting and bushy upright growth of young plants.",
            "Blossom drop and sharply reduced fruit set.",
        ],
        "organic_controls": [
            "Exclude whitefly vectors using fine insect-proof netting (50-mesh) and yellow sticky traps.",
            "Spray neem oil or insecticidal soap to suppress silverleaf whitefly populations.",
        ],
        "chemical_controls": [
            "No chemical cures a viral infection; manage whitefly vectors with targeted insecticides (imidacloprid, spiromesifen, or pymetrozine) per local rules.",
            "Remove and destroy infected plants immediately to prevent vector spread.",
        ],
        "field_care": [
            "Plant TYLCV-resistant tomato hybrids.",
            "Control weed hosts around fields and maintain a crop-free period where possible.",
            "Use reflective silver mulches early in the season to deter whiteflies.",
        ],
    },
    "tomato tomato mosaic virus": {
        "crop": "Tomato",
        "condition": "Tomato Mosaic Virus (ToMV)",
        "pathogen_type": "Viral",
        "symptoms": [
            "Mottled light-green and dark-green mosaic pattern across leaves.",
            "Narrowed, twisted, fern-like or malformed leaflets.",
            "Stunted plant vigor with uneven ripening or internal fruit browning.",
        ],
        "organic_controls": [
            "Immediately rogue and discard infected plants in sealed bags (do not compost).",
            "Wash hands and disinfect tools thoroughly using 10% bleach or 20% non-fat milk solution.",
        ],
        "chemical_controls": [
            "No chemical treatment cures plant viruses; avoid spraying unnecessary fungicides.",
            "Focus strictly on sanitation and vector/contact prevention.",
        ],
        "field_care": [
            "Use certified virus-free seeds and ToMV-resistant cultivars.",
            "Prohibit tobacco handling before touching tomato plants (related tobamoviruses spread mechanically).",
            "Sterilize benches, stakes, and trays between crop cycles.",
        ],
    },
    "tomato healthy": {"crop": "Tomato", "condition": "Healthy", **_HEALTHY_BASE_CONTROLS},
}

# Helpful alias normalization for alternate label phrasing from Hugging Face models
_CONDITION_ALIASES = {
    "tomato with early blight": "tomato early blight",
    "black measles esca": "grape esca black measles",
    "grape black measles": "grape esca black measles",
    "corn maize gray leaf spot": "corn maize cercospora leaf spot gray leaf spot",
    "orange citrus greening": "orange haunglongbing citrus greening",
    "citrus greening": "orange haunglongbing citrus greening",
    "two spotted spider mite": "tomato spider mites two spotted spider mite",
    "healthy apple": "apple healthy",
    "healthy blueberry": "blueberry healthy",
    "healthy cherry": "cherry including sour healthy",
    "healthy corn maize": "corn maize healthy",
    "healthy grape": "grape healthy",
    "healthy peach": "peach healthy",
    "healthy bell pepper": "pepper bell healthy",
    "healthy potato": "potato healthy",
    "healthy raspberry": "raspberry healthy",
    "healthy soybean": "soybean healthy",
    "healthy strawberry": "strawberry healthy",
    "healthy tomato": "tomato healthy",
}


def _normalize_label(label: str) -> str:
    """Normalize a class label into lowercase space-separated alphanumeric tokens."""
    text = label.lower()
    text = text.replace("___", " ").replace("__", " ").replace("_", " ")
    text = re.sub(r"\b(?:with|plant)\b", " ", text)
    text = re.sub(r"[^a-z0-9]+", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def _parse_crop_and_condition(raw_label: str) -> tuple[str, str]:
    """Best-effort parser for unseen class label formats."""
    if "___" in raw_label:
        crop_part, cond_part = raw_label.split("___", 1)
    elif " with " in raw_label.lower():
        parts = re.split(r"\bwith\b", raw_label, maxsplit=1, flags=re.IGNORECASE)
        crop_part, cond_part = parts[0], parts[1]
    elif " - " in raw_label:
        crop_part, cond_part = raw_label.split(" - ", 1)
    elif raw_label.lower().startswith("healthy "):
        crop_part = re.sub(r"^healthy\s+|\s+plant$", "", raw_label, flags=re.IGNORECASE)
        cond_part = "Healthy"
    else:
        crop_part, cond_part = "Crop", raw_label

    crop = re.sub(r"[_]+", " ", crop_part).replace(",", "").strip().title()
    condition = re.sub(r"[_]+", " ", cond_part).strip().title()
    return crop or "Unknown Crop", condition or "Unknown Condition"


def _build_fallback_entry(raw_label: str) -> dict[str, Any]:
    """Return a safe, structured agronomic fallback for any unmatched class label."""
    crop, condition = _parse_crop_and_condition(raw_label)
    lower_cond = condition.lower()

    if "healthy" in lower_cond:
        return {"crop": crop, "condition": "Healthy", **_HEALTHY_BASE_CONTROLS}

    if any(k in lower_cond for k in ("virus", "mosaic", "curl", "yellows")):
        pathogen_type = "Viral"
        organic = [
            "Remove and dispose of severely infected plants to reduce inoculum.",
            "Control insect vectors (aphids, whiteflies, thrips) using neem oil, soap sprays, or sticky traps.",
        ]
        chemical = [
            "No chemical cure exists for plant viruses; apply targeted insecticides only if vector thresholds are exceeded.",
        ]
    elif any(k in lower_cond for k in ("mite", "aphid", "beetle", "borer", "worm", "pest", "thrip")):
        pathogen_type = "Pest"
        organic = [
            "Apply neem oil, insecticidal soap, or release beneficial predators.",
            "Physically remove heavily infested leaves and spray undersides with water.",
        ]
        chemical = [
            "Use a selective, crop-registered pesticide/miticide rotated across modes of action.",
        ]
    elif any(k in lower_cond for k in ("bacteria", "bacterial", "greening", "canker")):
        pathogen_type = "Bacterial"
        organic = [
            "Apply fixed copper or Bacillus-based biological bactericides preventively.",
            "Sanitize tools and avoid working with plants when foliage is wet.",
        ]
        chemical = [
            "Use crop-registered copper bactericides according to local agricultural extension guidelines.",
        ]
    elif "late blight" in lower_cond:
        pathogen_type = "Oomycete"
        organic = [
            "Apply preventive copper hydroxide before cool, wet periods.",
            "Remove heavily blighted foliage immediately to limit spore spread.",
        ]
        chemical = [
            "Apply oomycete-targeted fungicides (chlorothalonil, mancozeb, or mandipropamid) per label.",
        ]
    else:
        pathogen_type = "Fungal"
        organic = [
            "Apply copper fungicide, sulfur, potassium bicarbonate, or Bacillus subtilis biofungicide.",
            "Remove and discard severely infected leaves to reduce spore load.",
        ]
        chemical = [
            "Apply a broad-spectrum protectant fungicide (chlorothalonil or mancozeb) if spread continues.",
            "Rotate fungicide modes of action to prevent resistance.",
        ]

    return {
        "crop": crop,
        "condition": condition,
        "pathogen_type": pathogen_type,
        "symptoms": [
            f"Visual indicators consistent with {condition} on {crop} foliage.",
            "Possible yellowing, necrotic spots, lesions, or localized tissue deformation.",
        ],
        "organic_controls": organic,
        "chemical_controls": chemical,
        "field_care": [
            "Improve airflow through proper plant spacing and selective pruning.",
            "Water at the base early in the morning to avoid prolonged leaf wetness.",
            "Rotate crops and clear infected plant debris after harvest.",
        ],
    }


def get_management_advice(predicted_label: str) -> dict[str, Any]:
    """Look up crop, condition, pathogen type, symptoms, and control guidance."""
    norm = _normalize_label(predicted_label)

    # 1. Exact normalized lookup
    if norm in DISEASE_KNOWLEDGE_BASE:
        entry = DISEASE_KNOWLEDGE_BASE[norm]
        return _copy_entry(entry)

    # 2. Explicit alias lookup
    for alias, target in _CONDITION_ALIASES.items():
        if alias in norm and target in DISEASE_KNOWLEDGE_BASE:
            return _copy_entry(DISEASE_KNOWLEDGE_BASE[target])

    # 3. Token-overlap fuzzy match for slight model phrasing differences
    norm_tokens = set(norm.split())
    best_match = None
    best_score = 0.0
    for key, entry in DISEASE_KNOWLEDGE_BASE.items():
        key_tokens = set(key.split())
        if not key_tokens:
            continue
        overlap = len(norm_tokens & key_tokens) / float(len(norm_tokens | key_tokens))
        if overlap > best_score:
            best_score = overlap
            best_match = entry

    if best_match is not None and best_score >= 0.72:
        return _copy_entry(best_match)

    # 4. Structured fallback
    return _build_fallback_entry(predicted_label)


def _copy_entry(entry: dict[str, Any]) -> dict[str, Any]:
    """Return a clean copy so callers cannot mutate the module dictionary."""
    return {
        "crop": entry["crop"],
        "condition": entry["condition"],
        "pathogen_type": entry["pathogen_type"],
        "symptoms": list(entry["symptoms"]),
        "organic_controls": list(entry["organic_controls"]),
        "chemical_controls": list(entry["chemical_controls"]),
        "field_care": list(entry["field_care"]),
    }


def evaluate_environmental_risk(
    *,
    pathogen_type: str,
    condition: str,
    is_healthy: bool,
    severity: str,
    temperature: float | None = None,
    humidity: float | None = None,
    soil_moisture: float | None = None,
) -> dict[str, Any]:
    """Evaluate disease-favorable environmental thresholds and expert review flag."""
    risk_notes: list[str] = []
    risk_points = 0
    ptype = pathogen_type.lower()
    cond_lower = condition.lower()

    has_any_sensor = any(
        val is not None for val in (temperature, humidity, soil_moisture)
    )

    if not has_any_sensor:
        risk_notes.append(
            "No temperature, humidity, or soil moisture readings were provided; "
            "environmental risk defaults to Normal."
        )
        environmental_risk = "Normal"
    else:
        if "mite" in ptype or "pest" in ptype or "arachnid" in ptype:
            # Spider mites thrive in hot, dry, water-stressed conditions.
            if temperature is not None:
                if temperature >= 28.0:
                    risk_points += 2
                    risk_notes.append(
                        f"High temperature ({temperature:.1f}°C) strongly accelerates mite reproduction."
                    )
                elif temperature >= 24.0:
                    risk_points += 1
                    risk_notes.append(
                        f"Warm temperature ({temperature:.1f}°C) moderately favors mite buildup."
                    )
                else:
                    risk_notes.append(
                        f"Cooler temperature ({temperature:.1f}°C) slows pest population growth."
                    )
            if humidity is not None:
                if humidity <= 40.0:
                    risk_points += 2
                    risk_notes.append(
                        f"Low humidity ({humidity:.1f}%) strongly favors spider mite outbreaks."
                    )
                elif humidity <= 55.0:
                    risk_points += 1
                    risk_notes.append(
                        f"Dry-to-moderate humidity ({humidity:.1f}%) supports mite activity."
                    )
                else:
                    risk_notes.append(
                        f"Higher humidity ({humidity:.1f}%) helps suppress spider mite spread."
                    )
            if soil_moisture is not None:
                if soil_moisture <= 30.0:
                    risk_points += 2
                    risk_notes.append(
                        f"Low soil moisture ({soil_moisture:.1f}%) induces drought stress, worsening mite damage."
                    )
                elif soil_moisture <= 40.0:
                    risk_points += 1
                    risk_notes.append(
                        f"Slightly dry soil ({soil_moisture:.1f}%) increases plant vulnerability to mites."
                    )
                else:
                    risk_notes.append(
                        f"Soil moisture ({soil_moisture:.1f}%) is adequate to limit drought stress."
                    )

        elif "viral" in ptype:
            # Warm/dry conditions encourage insect vectors (whiteflies, aphids).
            if temperature is not None:
                if temperature >= 28.0:
                    risk_points += 2
                    risk_notes.append(
                        f"High temperature ({temperature:.1f}°C) strongly elevates insect vector activity."
                    )
                elif temperature >= 24.0:
                    risk_points += 1
                    risk_notes.append(
                        f"Warm temperature ({temperature:.1f}°C) moderately favors whitefly/aphid movement."
                    )
                else:
                    risk_notes.append(
                        f"Moderate/cool temperature ({temperature:.1f}°C) limits vector reproduction."
                    )
            if humidity is not None:
                if humidity <= 45.0:
                    risk_points += 2
                    risk_notes.append(
                        f"Low humidity ({humidity:.1f}%) can promote rapid vector dispersal."
                    )
                elif humidity >= 85.0:
                    risk_points += 1
                    risk_notes.append(
                        f"Very high humidity ({humidity:.1f}%) may add secondary fungal pressure."
                    )
                else:
                    risk_notes.append(
                        f"Humidity ({humidity:.1f}%) is within a typical range."
                    )
            if soil_moisture is not None:
                if soil_moisture <= 30.0 or soil_moisture >= 80.0:
                    risk_points += 1
                    risk_notes.append(
                        f"Suboptimal soil moisture ({soil_moisture:.1f}%) stresses plants, reducing resilience."
                    )
                else:
                    risk_notes.append(
                        f"Soil moisture ({soil_moisture:.1f}%) is balanced for plant vigor."
                    )

        elif "bacterial" in ptype:
            if temperature is not None:
                if 24.0 <= temperature <= 35.0:
                    risk_points += 2
                    risk_notes.append(
                        f"Warm temperature ({temperature:.1f}°C) is highly favorable for bacterial multiplication."
                    )
                elif 20.0 <= temperature < 24.0:
                    risk_points += 1
                    risk_notes.append(
                        f"Mild temperature ({temperature:.1f}°C) moderately supports bacterial spot spread."
                    )
                else:
                    risk_notes.append(
                        f"Temperature ({temperature:.1f}°C) is outside the peak bacterial growth range."
                    )
            if humidity is not None:
                if humidity >= 80.0:
                    risk_points += 2
                    risk_notes.append(
                        f"High humidity ({humidity:.1f}%) prolongs leaf wetness, driving bacterial infection."
                    )
                elif humidity >= 65.0:
                    risk_points += 1
                    risk_notes.append(
                        f"Elevated humidity ({humidity:.1f}%) moderately favors bacterial spread."
                    )
                else:
                    risk_notes.append(
                        f"Lower humidity ({humidity:.1f}%) helps limit bacterial splashing and persistence."
                    )
            if soil_moisture is not None:
                if soil_moisture >= 75.0:
                    risk_points += 2
                    risk_notes.append(
                        f"High soil moisture ({soil_moisture:.1f}%) promotes splash dispersal and root stress."
                    )
                elif soil_moisture >= 60.0:
                    risk_points += 1
                    risk_notes.append(
                        f"Moist soil ({soil_moisture:.1f}%) can maintain humid microclimates near lower leaves."
                    )
                else:
                    risk_notes.append(
                        f"Soil moisture ({soil_moisture:.1f}%) is well-managed."
                    )

        else:
            # Fungal, Oomycete, or Healthy preventive assessment
            is_late_blight = "late blight" in cond_lower
            if temperature is not None:
                if is_late_blight and 10.0 <= temperature <= 24.0:
                    risk_points += 2
                    risk_notes.append(
                        f"Cool-to-mild temperature ({temperature:.1f}°C) is ideal for rapid late blight progression."
                    )
                elif not is_late_blight and 18.0 <= temperature <= 28.0:
                    risk_points += 2 if not is_healthy else 1
                    risk_notes.append(
                        f"Temperature ({temperature:.1f}°C) is in the optimal range for fungal spore germination."
                    )
                elif 12.0 <= temperature <= 32.0:
                    risk_points += 1
                    risk_notes.append(
                        f"Temperature ({temperature:.1f}°C) allows moderate fungal activity."
                    )
                else:
                    risk_notes.append(
                        f"Temperature ({temperature:.1f}°C) is less favorable for common foliar fungi."
                    )

            if humidity is not None:
                if humidity >= 80.0:
                    risk_points += 2
                    risk_notes.append(
                        f"High humidity ({humidity:.1f}%) strongly accelerates fungal/oomycete disease risk."
                    )
                elif humidity >= 65.0:
                    risk_points += 1
                    risk_notes.append(
                        f"Elevated humidity ({humidity:.1f}%) moderately raises foliar disease risk."
                    )
                else:
                    risk_notes.append(
                        f"Humidity ({humidity:.1f}%) is low enough to discourage rapid fungal infection."
                    )

            if soil_moisture is not None:
                if soil_moisture >= 75.0:
                    risk_points += 2
                    risk_notes.append(
                        f"Saturated soil moisture ({soil_moisture:.1f}%) fosters canopy humidity and root/stem pathogens."
                    )
                elif soil_moisture >= 60.0:
                    risk_points += 1
                    risk_notes.append(
                        f"Elevated soil moisture ({soil_moisture:.1f}%) slightly increases moisture-driven disease risk."
                    )
                elif soil_moisture <= 25.0:
                    risk_points += 1
                    risk_notes.append(
                        f"Very low soil moisture ({soil_moisture:.1f}%) may cause water stress and weaken immunity."
                    )
                else:
                    risk_notes.append(
                        f"Soil moisture ({soil_moisture:.1f}%) is in a healthy range."
                    )

        if risk_points >= 4:
            environmental_risk = "High"
        elif risk_points >= 2:
            environmental_risk = "Moderate"
        else:
            environmental_risk = "Normal"

        if is_healthy and environmental_risk != "Normal":
            risk_notes.append(
                "Although the crop currently appears healthy, monitor closely as local weather favors outbreaks."
            )

    flag_for_expert_review = (severity == "High") or (environmental_risk == "High")
    if flag_for_expert_review:
        reasons = []
        if severity == "High":
            reasons.append("visual severity is High (>40% affected area)")
        if environmental_risk == "High":
            reasons.append("environmental risk is High")
        risk_notes.append(
            f"Flagged for expert agronomist review because {' and '.join(reasons)}."
        )

    return {
        "environmental_risk": environmental_risk,
        "risk_notes": risk_notes,
        "flag_for_expert_review": flag_for_expert_review,
    }
