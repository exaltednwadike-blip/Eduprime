export type OutlineGroup = { title: string; topicIds: string[] };

/**
 * The order topics are taught in, and the part of the subject each one belongs to.
 * Topics added later in the admin panel and not listed here still show, under "More topics".
 */
export const OUTLINE: OutlineGroup[] = [
  {
    title: "Introduction to anatomy",
    topicIds: [
      "72e78cb2-a0ec-4ee5-b448-531bb8e0d245", // Anatomical positions, terms and movement
      "4f969825-c170-46e1-8928-81559959c614", // Classification of bones
      "8ad6df8c-c2dd-4a8f-860b-0fd208652e10", // Classification of joints
    ],
  },
  {
    title: "Upper limb",
    topicIds: [
      "e8d33bda-11e7-490d-9835-ee07a70a7948", // Bones of the upper limb and ossification
      "23647094-2f1a-43a0-9327-78a3f47ab3ad", // Pectoral Region, Axilla and Shoulder Region
      "7f4ce1e4-6081-42d1-8902-8ecb0627b4f7", // Mammary Gland
      "e8cb86cb-2aa9-4eb0-b00b-53cba9c82be6", // Brachial Plexus
      "1d888be4-1e4b-4fe3-b5b6-749f7bfd6eab", // Shoulder Joint and Elbow Joint
      "8ab168ab-4fe0-4269-a0e7-27e86b7b134f", // Anatomy of the arm
      "12679a11-f803-48c4-812d-9fe584681b4f", // Anatomy of the forearm
      "0a133f7a-c1b5-4c31-82a2-e5e566fb8f74", // Radio-Ulnar and Wrist Joints
      "d806f625-d714-4d62-8124-203db500bc16", // Dorsum of the Hand and Palm I
      "973f3ce2-0800-4f21-b1c9-84a9f888fff2", // Palm II
      "a56175dc-d883-45b7-93e4-e327e983e966", // Median Nerve
      "39303dc8-aa85-44a7-a706-28e371aa921a", // Ulnar Nerve and Cutaneous/Segmentation Innervation of the Upper Limb
      "d7245eea-6042-4e65-99d2-62f53b6ced2a", // Radial Nerve
      "2ed0cd0d-1e03-4e39-99a4-7b631b93c359", // Arteries of the upper limb
      "4c24c8b1-2f85-4e84-86aa-d7817bf228f1", // Anastomosis Around the Shoulder, Elbow and Wrist
      "1f9af19a-a7df-49c1-9053-f4adaafb919d", // Lymphatic and Venous Drainage of the Upper Limb
    ],
  },
  {
    title: "Thorax",
    topicIds: [
      "67eb3ac2-9458-4cd2-8413-50a4604efa4d", // Thoracic wall/Thoracic Part of Autonomic Nervous System
      "ffba27ef-eb35-4280-ade5-0e1e899bd34f", // Pleural/Lungs/Broncho-Pulmonary Segment
      "858da70f-2141-4c45-9bd2-dbf9912f093e", // Mediastinum
      "2537803d-8977-4e3a-bf07-231d4257d219", // Heart
      "0c1d9c44-e901-410a-9867-45dcad601b93", // Trachea
      "c627e7e0-1783-45d6-9dec-ae15a59c9854", // Oesophagus
      "4736516e-18f2-4c1b-b6d7-f1f98c15bbc4", // Thoracic Duct/Azygous Vein/Hemi-Azygous Vein
    ],
  },
  {
    title: "Abdomen",
    topicIds: [
      "d1db3896-0efb-4d2b-b4d1-2295570ab06b", // Anatomy of the Inguinal Canal and Hernias
      "3939ec42-37b0-4909-863d-e7fbad050e9c", // Ileum, Jejenum, Colon, Appendix
      "2f6fb25a-0f32-425c-9676-ad65902cf065", // Kidneys/Suprarenal Gland
      "54fa7fa5-32c9-41c9-840f-e58f4e714a34", // Kidneys and suprarenal gland
    ],
  },
  {
    title: "Head and neck",
    topicIds: [
      "1395873f-e08b-4bd4-932c-a523f4746b77", // Trigeminal Nerve
    ],
  },
  {
    title: "General physiology",
    topicIds: [
      "b1767a22-bdcb-4da8-b964-205681bed615", // Introduction to physiology
      "b5c9c37a-44d1-4e63-93a5-331382c2a5fb", // Homeostasis and control systems
      "c46e2dc1-8e0a-4a25-ae15-00e322b096bd", // Cell structure and functions
      "6c731450-295a-4ee2-b7eb-a59c561e7adc", // Cell organelles
      "bc5e88b3-deca-4179-b6d2-f992951d2065", // Transport across cell membrane
      "4d728c4d-6c1f-50bf-b1b2-cf52dc42ecfa", // Body fluids and oedema
      "6397d0f7-9c71-51ca-9251-8e39aaccdd01", // Cell signalling
      "1bf298fd-7b28-414f-90f1-431fbb83e226", // Temperature regulation
    ],
  },
  {
    title: "Blood",
    topicIds: [
      "24a01aaf-da0e-4124-870f-c355490b1225", // General Blood Composition
      "6384f804-d7b1-48fd-9924-b94572ce1aba", // Erythropoiesis
      "e67278c7-35f7-43bf-8219-61f3c84f8ef0", // Red Blood Cell
      "f0562118-d47c-414f-860e-101249099c37", // Anaemia
      "3c15729c-252a-43a4-b70d-21bcd8537559", // Blood Grouping and Rhesus
      "6a0cadcc-4132-43f3-8357-dd18ea516f4d", // White Blood Cell
      "d124f9fc-b5f3-4647-a576-4a91d5e74a4b", // Immunity
      "212cd042-3a3b-4a9d-afb5-06afb1f978ee", // Platelets
      "e44f5352-3e33-4e5f-85b0-60dfaf867263", // Hemostasis
    ],
  },
  {
    title: "Excitable tissues: nerve",
    topicIds: [
      "38c1823a-3339-4be9-a0d5-a9b6ab9ae774", // Introduction to Excitable Tissues
      "a44e2384-a734-4704-af3b-f91203b8f992", // Structure of a neuron
      "91ac275b-8c01-44c2-ab76-3d2460453ccd", // Membrane potential
      "3ac576a3-3999-44a8-80d8-a3140e6b9a07", // Stimulus-response characteristics
      "da880f21-af49-49bd-b3de-f61da2ea2c4e", // Central synaptic transmission
      "78fe4903-ea0d-49dd-8773-75bb5cccf3f5", // Autonomic Receptors
    ],
  },
  {
    title: "Excitable tissues: muscle",
    topicIds: [
      "f471cda0-64fe-4cd2-b409-541e92f52119", // Neuromuscular Transmission
      "ed40674d-5598-4966-94b1-f3fee8795351", // Skeletal muscle
      "c7deb50d-cded-48c7-86c1-63259ba1271a", // Smooth Muscle
      "82c67b63-369c-4389-950c-72d5f1c3e0af", // Cardiac Muscle
    ],
  },
  {
    title: "The nervous system",
    topicIds: [
      "dedf8e9c-c8c4-55d0-8e4a-2fc474b4f5cf", // Sensory receptors and somatic sensation
      "de02149f-e07a-5f38-af0e-bc5419255b0c", // Pain and analgesia
      "f4cf3370-8e07-552f-834a-1a8267bd6478", // Spinal cord and reflexes
      "66f2ef0a-d117-5ce6-bac0-dc24a17c4488", // Motor cortex and descending tracts
      "da4ef6a1-52f0-5f8b-b17b-0c35e0b7f06d", // Functions of the cerebellum
      "8cd3d449-b22b-5d0b-bcec-32ceefeb8b1a", // Functions of the basal ganglia
      "a01dfe39-8384-5fd9-b220-2fb726895a9a", // Posture and the vestibular system
      "8504008e-caaf-5768-8bb8-a65fa224344a", // Hypothalamus and limbic system
      "ee116e49-1a2b-5aaf-9d8b-33c8019c99f0", // Sleep, EEG and consciousness
      "64890fde-6dff-57dd-9570-0014f7159b91", // Learning, memory, speech and higher functions
      "6e9c0dc5-99dd-559f-9961-efdbec4332f0", // Cerebrospinal fluid and cerebral blood flow
      "27c51870-e08f-54f0-a9af-1ad5a9f14cd8", // Autonomic nervous system
    ],
  },
  {
    title: "Special senses",
    topicIds: [
      "39e345ce-5619-51dd-ad0a-041c93aa8414", // Vision
      "1151f06d-5890-5557-ad96-6821fc539267", // Hearing
      "d663f49d-eafa-53af-816a-0349650b213c", // Taste and smell
    ],
  },
  {
    title: "Heart and circulation",
    topicIds: [
      "5f5bc53b-b900-5a67-89ed-a59cd8f9b47f", // Electrical activity of the heart and ECG
      "e9e91f4e-b70c-5cfe-8448-f748ec82fc6f", // Cardiac cycle and heart sounds
      "6b0d30c9-8f17-5faf-a7d5-815517dea7c4", // Cardiac output
      "64f398ab-2d0c-57ee-b067-6f646bacd884", // Haemodynamics and blood vessels
      "d79e5052-195d-5f3d-a5b0-44808f5d4053", // Arterial blood pressure and its control
      "f422c5ff-8f71-5041-aca8-58a599a3e332", // Capillaries, veins and lymph
      "25dc3037-711a-508a-b844-6182bbe144b9", // Regional circulations
      "cc04391b-be43-5aca-a517-4282849da175", // Shock and heart failure
    ],
  },
  {
    title: "Respiration",
    topicIds: [
      "8cd0508e-6023-5c2d-9709-8c661fa06615", // Mechanics of breathing
      "ea20edad-5894-5646-a20f-9a164ab682cf", // Lung volumes and ventilation
      "871f7d2e-9d98-5089-9ff5-2678ce70936b", // Gas exchange and pulmonary circulation
      "6fec9f77-cb42-5492-8729-e00ecf6138a2", // Transport of oxygen and carbon dioxide
      "66c42090-93e6-5470-84a9-36e846aa8f1b", // Control of breathing
      "afe016d9-b28e-51f3-874d-9cd5490c4a8c", // Hypoxia, altitude and diving
      "67bf694d-f33d-5e58-ad1b-c554540e2017", // Exercise physiology
    ],
  },
  {
    title: "Kidneys and acid-base balance",
    topicIds: [
      "39d0708b-b62c-569a-99df-4769453f1c11", // Glomerular filtration and renal blood flow
      "6d6c0565-6c3a-57d7-a276-7c2a48a27b5e", // Tubular reabsorption and secretion
      "0012e4d0-373b-544d-9440-77fcc2b42330", // Concentration and dilution of urine
      "d7d6302c-29c8-5baa-a776-e5830ea09ceb", // Renal control of electrolytes and fluid volume
      "d764d237-e178-553a-93ef-0e00c9fbb981", // Acid-base balance
      "1bb3219c-130b-5193-aebd-ff09dc3ea4e0", // Micturition
      "65a3b231-64a6-5940-a05e-d5ab11a48a22", // Clearance, diuretics and renal failure
    ],
  },
  {
    title: "Digestive system",
    topicIds: [
      "f1730444-0276-5287-944b-361fac9c997b", // Salivary secretion and swallowing
      "0fb41bcc-617a-5b6d-9667-109c168c6465", // Gastric secretion and motility
      "34e6b440-85e8-52b8-805f-4f0ea31197ed", // Pancreatic secretion
      "e61b2923-7b31-5960-af0f-99963def7d8a", // Liver and bile
      "7b0a6fd4-8619-51a1-86c0-686873c19821", // Intestinal digestion and absorption
      "482d7423-3c2e-5dbe-a243-e77fcd8f4729", // Intestinal motility and defaecation
      "e0682335-336b-555a-9302-e7d0da1d38df", // Gut hormones and enteric nervous system
    ],
  },
  {
    title: "Hormones",
    topicIds: [
      "187044b4-a023-5ca8-a092-d10bfd1c63fb", // Principles of hormone action
      "b269bdc1-cec2-524c-9d33-2433443cded9", // Pituitary gland
      "1eb4948d-3d14-5bbf-8969-6a70e9ccb07a", // Thyroid gland
      "bd907a5e-1aab-5e61-972b-7d84ab475e66", // Adrenal gland
      "ada6489e-3ae8-54e2-89fb-62ec1a67663f", // Endocrine pancreas and blood glucose
      "5d23464d-2dc4-5c9d-b0d8-21c8cea470eb", // Parathyroid, vitamin D and calcium regulation
      "7d7fb1f2-e4fa-5757-ac8d-c2ec0a029569", // Pineal gland, thymus and other hormones
    ],
  },
  {
    title: "Reproduction",
    topicIds: [
      "a072a5bc-ad08-5c4a-93cd-f97c074c3ec9", // Male reproductive physiology
      "f4c1b4ca-af96-5238-b279-c02acfd760ef", // Female reproductive physiology and menstrual cycle
      "49d1160e-1dc4-5135-a52f-50503143334a", // Pregnancy, parturition and lactation
      "f7e1d4c2-84ea-5f2c-8e88-3dbffdd9f576", // Sex determination, puberty and contraception
      "1d099ca4-b109-5fe1-b0fe-24f2453e9719", // Fetal and neonatal physiology
    ],
  },
  {
    title: "Acids and bases",
    topicIds: [
      "ca9dc947-90ac-4ec7-8c26-76bddf082665", // Theory of weak acids and bases
    ],
  },
  {
    title: "Carbohydrates",
    topicIds: [
      "62cd5622-8d55-4ebb-b8e6-20ac2bb15fe3", // Definition and functions of carbonhydrate
      "b298524c-b7bf-470b-9c80-41f419a86cd1", // Classifications, nomenclature and description of monosaccharides
      "10d41f5e-9de8-4121-9835-a6881c7d1254", // Stereochemistry
      "283346da-295b-4423-ba38-5922904a5576", // Derivatives of monosaccharides
      "d74323ee-7351-4576-944e-abf6b02a7f56", // Common chemical reactions of some carbohydrates
      "50f3cbc4-9fcd-41d3-a051-56360abbc2b1", // Reducing and non-reducing sugars
      "7601500c-d5fc-405c-9bf5-3370d271d017", // Oligosaccharides and Polysaccharide
      "c66f6ccf-5ae1-42cd-96a7-b341b22dd0b1", // Complex polysaccharides
    ],
  },
  {
    title: "Amino acids and proteins",
    topicIds: [
      "70476741-64f6-4cec-b89d-6ff6985fa40d", // Structure and general properties of amino acids
      "3a1cade9-3ac7-4b95-ac76-0d5aa2ab2bb4", // Amino acids
      "f6b5e40e-8180-4f61-8e90-d2216ec11238", // Reaction and quantitative determination of amino acids
      "d6d00823-9d8f-4a97-821d-e8c87f5eac44", // Protein cloassification and properties
      "c7f6cb18-32b5-4e0a-afc8-cedaa846d63b", // Structure and analysis; sequencing of proteins
      "cbb7bcf7-d822-45ee-85b9-dd133a03bb53", // Qualitative and quantitative determination of proteins
    ],
  },
  {
    title: "Lipids and membranes",
    topicIds: [
      "4e8a4d21-41d7-4fca-b9a9-5a9c4741ef7d", // Properties and general function of lipids
      "990256d7-c2fe-464d-89a8-5618ff8cab3c", // Classification of lipids
      "54a3e65e-4e44-482a-892a-0b8a74ec7678", // Physiological/Biological importance of complex lipids
      "b153fd1e-9baa-43b7-8e52-940ed282e9fb", // Role of cholesterol and proteins in membrane structure
    ],
  },
  {
    title: "Nucleic acids",
    topicIds: [
      "8a31b780-b03d-4ec7-ab56-3a23cba9e01c", // Nature and functions of nucleic acids
      "af4c4deb-a6a9-4e6d-9a7e-d342d7951a64", // Nucleosides
      "429da724-416f-42d8-b1c6-b25d5b696892", // Nucleotides
      "77e2cb42-524a-4c12-b274-f74184c317a5", // DNA (Watson-Crick model)
      "c06c9fb8-cc30-4aef-a2f4-0dc45b7137f8", // Physical and chemical properties of DNA
      "b90803ce-e3b4-44bd-976b-8eac0ff6fd2c", // Nuclease
      "b71a2ac7-2fb1-4655-adcc-61e9efec6323", // Structure and properties of histones
      "dd38b9d6-76b8-412b-bbf0-4485a9cce423", // Structure of nucleosomes and chromosomes
    ],
  },
  {
    title: "Digestion and absorption",
    topicIds: [
      "068d64f3-69d1-409d-a49e-cb3935051feb", // Digestion and absorption of carbohydrates
      "dd5f0310-6452-40ae-8907-51212bf19883", // Digestion of proteins
      "79804061-e8ac-4337-936b-98281b008c38", // Digestion of lipids
      "43a675d3-58b5-4c3d-8642-db7d74b620fa", // Digestion of dietary nucleic acids
      "08c3ca4b-6af7-45a7-a94b-084b61a82a89", // Disorders of digestion and absorption
    ],
  },
  {
    title: "Metabolism",
    topicIds: [
      "3114aaa8-ff59-4721-a3a0-325d0fb04b73", // Aspects of metabolism
      "c762f92c-db6c-4639-a3db-d2ebe26a2ffa", // Major functions of metabolism
      "b5b98542-88d0-4bd1-a0b1-584ec088855d", // Stages in metabolism
      "88a799ae-6791-43cb-87c4-51dfc4a65c8b", // Roles of enzymes in metabolism
      "675fc51d-65db-53c1-bc5b-2526a6d8872e", // Enzyme kinetics, inhibition and regulation
      "d4c8d481-9953-46cb-ace8-459671fb0ecc", // Glycolysis
    ],
  },
  {
    title: "Energy and carbohydrate metabolism",
    topicIds: [
      "34fd7026-9bb1-5536-b1ac-80a064588c1d", // Bioenergetics and thermodynamics
      "099278e9-ed8c-5f5a-8fb1-f3ba92b4119d", // Citric acid cycle
      "bf04d57c-8a53-5b36-8339-54b76510e926", // Electron transport chain and oxidative phosphorylation
      "7ffaf31e-2831-5bca-a18c-4ff0c8aed47b", // Gluconeogenesis and glycogen metabolism
      "a851b7d0-7cfa-5afa-900d-1ff0095cc677", // Pentose phosphate pathway and metabolism of other sugars
    ],
  },
  {
    title: "Lipid metabolism",
    topicIds: [
      "ebd951ee-d814-5542-8931-464e3e893611", // Fatty acid oxidation and ketone bodies
      "d270a360-8536-5649-9e22-abaccea75c11", // Synthesis of fatty acids, triacylglycerols, phospholipids and eicosanoids
      "4ee476cf-9c1a-532b-9d74-27fadb97752b", // Cholesterol, bile acids and lipoprotein metabolism
    ],
  },
  {
    title: "Amino acid, nucleotide and haem metabolism",
    topicIds: [
      "0659e41c-378d-5881-a0c4-1c359dd3336c", // Amino acid metabolism and the urea cycle
      "d657a5b9-f60a-5237-a22e-cb3c1ff5e9eb", // Purine and pyrimidine metabolism
      "df600b53-9ed4-5dd9-8f44-359ee021cb88", // Haemoglobin and haem metabolism
      "183f1cdf-c53a-5431-b24a-ecfcd95562fa", // Inborn errors of metabolism
      "05862090-1f49-5205-9c57-f540986c9310", // Integration of metabolism, fasting and diabetes
    ],
  },
  {
    title: "Molecular biology",
    topicIds: [
      "bc480af7-2ecb-53d4-806c-1438ff785dec", // DNA replication, mutation and repair
      "046a18fa-1c87-52ef-bf59-30658cfa0947", // Transcription and protein synthesis
      "18c275a3-c799-51ca-96d0-5a8f406fa5e4", // Gene regulation and recombinant DNA technology
    ],
  },
  {
    title: "Nutrition, vitamins and minerals",
    topicIds: [
      "c745813e-4088-54c5-95f1-df46a6831489", // Nutrition and energy balance
      "71a13e76-02db-5910-9d7a-db6a0a208cc4", // Vitamins and coenzymes
      "21679293-4d7e-525d-84ac-58491e8f5094", // Minerals and trace elements
    ],
  },
  {
    title: "Hormones, tissues and clinical biochemistry",
    topicIds: [
      "7b38ccb4-f656-53be-b8af-37c5b8dc7250", // Hormones and cell signalling
      "aab8e4b0-067e-52e3-b118-2285c88129cc", // Biochemistry of muscle and connective tissue
      "0eef9e3e-cd95-5728-a41c-a57066668641", // Neurochemistry
      "986284b2-953e-5b5b-bc5e-f7e99cd66d8c", // Immunology
      "a8046652-0ba4-52e8-8fc0-a48cddcbec6e", // Detoxification of foreign compounds
      "7c36d393-5641-5077-9e71-1c652275fd35", // Clinical biochemistry and organ function tests
      "46362b54-e675-5d4c-ab3a-4abb73537dc4", // Biochemical techniques
    ],
  },
  {
    title: "Living things and the cell",
    topicIds: [
      "7b37135c-bf37-4860-a625-9e15d334cd38", // Living and Non-living Things
      "c16ce247-ecd8-4c3b-bfe3-7a215f208389", // The Cell Concept
      "7b73ee9b-4165-4680-8540-22c7c264bdd3", // PH Buffers and Transport Across Biological Membranes
    ],
  },
  {
    title: "Molecules of life",
    topicIds: [
      "2855d125-2595-4833-8210-6d11161e6ff5", // Inorganic elements
      "b6c99dec-2f5c-4b95-878e-095f56491f2d", // Carbohydrate, Sugars, Starch, Glycogen and Cellulose
      "c1276124-27ee-498f-826a-1caeb7157b1e", // Amino acids and Proteins
      "35846f66-11c7-4d0a-9345-86459a522a79", // Lipids, Nucleotides and Nucleic Acids
      "9f8c4087-d2b5-4591-a599-0cb450a32a35", // Aldehydes, Ketones and Fatty Acids
    ],
  },
  {
    title: "Viruses, protists and fungi",
    topicIds: [
      "02ad3f66-298b-4e4b-8174-ef1d169e97cf", // The Viruses
      "1509af06-bec2-4a9c-b123-9a714476fbd5", // Eukaryotic Protists: Protozoa
      "77d74521-0331-4d22-8c3f-743cd187eca3", // Eukaryotic Protists : Fungi and Algae
    ],
  },
  {
    title: "Plant kingdom",
    topicIds: [
      "fd142ccc-2931-4a47-84fb-0c9b7e10ac6f", // Taxonomy of Plants
      "47f2c586-ad09-4666-a59a-2096f4d46d45", // Plant Tissues
      "cb4eb87b-b80a-4c14-8531-219681a0fa79", // Bryophytes
      "db9c7f66-c80d-47ba-a417-8708e3208c2f", // Pteridophytes
      "7ce584cd-f54d-4fbf-80b4-021a44f43b88", // Spermatophyta
    ],
  },
  {
    title: "Animal kingdom",
    topicIds: [
      "e990b750-43a5-4303-8b71-0bc894824031", // Overview of Animal Cell and Taxonomy of Animals
      "4f259ebb-18e9-4ec6-b93c-3718a8b00e02", // Animal Tissues
      "f7cac8e9-f8b8-4e39-b2e5-a1b6ddb26e8e", // Arthropoda and Annelida
      "464a927c-750d-477a-af03-7018b281430f", // Mollusca, Echinodermata and Chordata
    ],
  },
  {
    title: "Energy and metabolism",
    topicIds: [
      "5d3b2463-1296-4187-9d1c-f659472e03dd", // Introductory Molecular Metabolism
      "1384a1e1-93e2-4c3c-9fbe-34739fdb1e06", // Enzymes
      "60f06762-175f-410c-81bb-6ee19b5a68bd", // Autotrophic Nutrition and Photosynthesis
      "84ee8551-7f33-4065-a7d1-164d739f15c7", // Aerobic Metabolism
      "b903b71f-2db7-4303-b245-ae07f918e845", // Anaerobic Metabolism
      "b8317269-01de-47f7-9ecb-32700dc89d1d", // Uses and Forms of Energy derived from Respiration
    ],
  },
  {
    title: "How plants work",
    topicIds: [
      "b0ef16ae-f10a-4ecf-9bd0-4eb18d00b949", // Water Relations and Transport in Plants
      "b87eb461-1113-4ba4-8c44-07c1b3901c92", // Control and Coordination in Plants
      "7c7a5004-073f-4863-8515-a23fc8be568d", // Continuity in Plants
      "1f176faa-654f-475f-9463-8af56316fce7", // Plant Relation to their Environment
    ],
  },
  {
    title: "How animals work",
    topicIds: [
      "5f5fa394-8af5-4af9-b1a1-8bd72ba4007e", // Nutrition in Animals
      "e3016b7f-5c6d-49d9-aa74-f8f1e8063d05", // Transport in Animals
      "ba76bcc4-75de-4387-a4f8-860cce66dcb6", // Control and Coordination in Animals
      "1bd41fbd-0f67-458f-9b5f-0720e478ddef", // Reproduction in Animals
      "f7165287-7679-42e1-8a32-dbddab1bdb7b", // Animals and their environment
    ],
  },
  {
    title: "Inheritance and evolution",
    topicIds: [
      "a2fa0b3c-da79-4a20-a266-2908911549ea", // Cell Cycle and Cell Division
      "9f12085f-46bf-4472-afcf-07fb1a37c92e", // Chromosomal Basis of Inheritance
      "27c44c71-f76a-41d7-b7cf-25a13bb0139d", // Evolution and Variation
      "052af41e-9401-4032-8128-ba68bbcdb229", // New Advances in Genetic Modification
    ],
  },
  {
    title: "Health and microbes",
    topicIds: [
      "300bd3a2-164e-4475-8ab2-c29d9a13f593", // Health and Diseases
      "204a43d9-b285-4a13-976c-38bf677c46ca", // Beneficial Uses of Microorganisms
    ],
  },
  {
    title: "Genetics",
    topicIds: [
      "17aa521a-0d7e-40fc-9fc4-b9e1a5908e2b", // Introduction to Genetics
      "7eead2da-ebb1-4014-b23e-9e4dfbb5a9b4", // Overview of the Cell
      "416cac61-d561-46fe-b0fb-64916af45c38", // Mitosis and Meiosis
      "1d73011b-a3dd-45fd-ba14-c04e50eb5e85", // Chemical Basis of Inheritance
      "8a93bc73-6653-44f3-b3ef-8aca1f53e035", // Deviations from Classical Mendelian Ratios
      "b4af4dd6-8392-4e17-ab34-66684b45cbe0", // Human Genetics
      "f779c985-e1cd-4475-ab90-bfca154779c6", // Genetic Basis of Some Human Disease
      "aa5093b7-4606-4b06-acf4-518b7720da79", // Eugenics, Euphenics and Genetic Counselling
      "ba0a44d8-35a6-4ca7-871d-02bcde3aa945", // Current trend In Genetics
    ],
  },
  {
    title: "Atoms and bonding",
    topicIds: [
      "29197b7f-143f-451c-a11d-5d041baaa6a1", // Atomic Structure
      "2bc0cf49-7f2d-4839-beb1-ed7fa270e137", // Quantum Theory
      "5c07acdd-b1a3-408f-96b6-f4585efcef24", // Schrodinger Equation and Quantum Theories
      "d5285d81-0aa2-42e6-b08d-73640233b7af", // Electronic Configuration of Elements and Ions
      "c94e37ac-2c86-4b86-bdbb-bf6469bfa7e8", // Periodic Table
      "70b7a6fb-4a65-491b-97ed-24d44df28459", // Chemical Bonding
    ],
  },
  {
    title: "Calculations and nuclear chemistry",
    topicIds: [
      "e78281fe-9dca-4c54-ba7e-865f0a67aef0", // Stoichiometry
      "035656b9-54f5-4003-9517-7a4f21905550", // Nuclear Chemistry
    ],
  },
  {
    title: "Organic chemistry",
    topicIds: [
      "016f9fe0-657e-4a16-8852-81c4de10fdbd", // Alkane/Alkene/Alkyne Nomenclature & Functional Group
      "410c0543-4f44-486f-8cf4-c7a9dd432a37", // Alcohol, Ether and Ester
      "6d9f58d2-8822-47fc-bc00-5a95a952a92b", // Aldehydes, Ketones, Carboxylic Acid & Derivatives
      "c4971630-0bbb-4f4e-a584-0985815a2d62", // Reaction Mechanism & Chemical Kinetics
      "f78f1277-cf59-451d-8dc0-9ce5aec1ae86", // Structure Determination (Qualitative and Quantitative Analysis)
    ],
  },
  {
    title: "Measurement and motion",
    topicIds: [
      "8fb4803e-e583-42ea-a74a-331492cf03ea", // Systems of Measurement
      "4dbd489f-95bc-47a0-a805-89e54d65e449", // Motion in One and Two Dimensions
      "1da118f8-f039-4de9-b436-15b4c86872b9", // Vectors and Motion in Two and Three Dimensions
    ],
  },
  {
    title: "Forces and energy",
    topicIds: [
      "a8c110f3-bc46-4376-be0b-2e8ae77546d9", // Newtons Law and Linear Dynamics
      "b8632dd3-246a-4c8d-98b2-8a33bdd38f6a", // Work, Energy and Power
      "e69ab423-0f9f-4515-a1d5-0f3313084379", // Systems of Particles and Conservation of Momentum and Collisions
    ],
  },
  {
    title: "Rotation and equilibrium",
    topicIds: [
      "9bf683ab-b80c-4330-96ae-065a9265ad7c", // Circular and Harmonic Motion of a Particle
      "9f2c3287-ff54-49a6-a47c-279970197a26", // Rotational Dynamics of Rigid Body
      "199c9536-84cb-45fb-a6f7-f3f667db1d89", // Static Equilibrium of Rigid Bodies
    ],
  },
  {
    title: "Matter and fluids",
    topicIds: [
      "481ef5cb-e707-4ee1-9ec6-f76c2e668773", // Properties of Matter
      "ed2cf442-b1a7-402d-ab3a-ee8d5bde4293", // Hydrodynamics
    ],
  },
  {
    title: "Electricity",
    topicIds: [
      "400d75ee-c7a6-45f6-8ea1-f09fcdb815a4", // Electric charge and Electric field
    ],
  },
  {
    title: "Foundations",
    topicIds: [
      "40901cea-e7fd-470c-a646-5ed1e5545661", // Parasitism and Other Animal Association
      "4bcd9955-0f9c-4e0e-aa74-e37faaa71369", // Basic Immunology
      "3a219979-a909-44a3-8bb6-2300c959610e", // Basic Practical Parasitology
    ],
  },
  {
    title: "Parasitic infections",
    topicIds: [
      "0e097a74-a4a4-45ed-8d10-39d1d84cdcc1", // Protozoan Infections and Diseases
      "de765b69-aa11-48db-8ef1-2a78805e8c6a", // Plathehelmenthic Infections
      "1f5582b1-bdfe-4d9b-afa0-bccd352b7235", // Parasitic Nematode Infections
    ],
  },
  {
    title: "Insects and other arthropods",
    topicIds: [
      "a303d4d6-53ed-4cfc-a256-f2a8c7e8139d", // Insects of Medical importance
      "0b1cfd30-4fb2-4b14-828d-7a03b241b675", // Parasitic anthropoids other than insects
    ],
  },
  {
    title: "Other infections",
    topicIds: [
      "baeb9fc0-a058-440c-8734-5f5c0bb0ad09", // Viral infection and disease
      "adcd16f6-ad55-44b2-989c-ba7b25c43c1b", // Rickettsial, spirochaetal and Bacterial disease
    ],
  },
  {
    title: "Language and communication",
    topicIds: [
      "31dd60f2-0d38-4d70-b40f-904900fa44c3", // Human Communication
      "eb1a0f08-8dc4-4525-a926-580f0aee618b", // Language: Meaning Characteristics and Function
      "4dfceb02-b3f2-428c-8ad8-df7ec9af2554", // Varieties of English
      "431c7bed-a3fa-4d69-a1c0-2d40a14d1e69", // The English Language Registers
      "fe5270ea-aa2f-4059-baa1-74707e247233", // English as a Second Language In Nigeria
    ],
  },
  {
    title: "Speaking and listening",
    topicIds: [
      "b6653a31-ccb4-4ae9-94af-c80dc610a027", // Phonetics and Phonology
      "512caba2-5c99-471a-9d3f-27ee287d8c13", // Listening Skills
      "6b248cbf-bcd3-4e8d-8477-25178056ee65", // Oral Communication: Principles of Effective Delivery
    ],
  },
  {
    title: "Reading, study and writing",
    topicIds: [
      "47551334-bb3a-4701-9f27-a28121eeb1a5", // Reading Techniques and Strategies
      "72b7a6eb-f962-421c-8412-991561ee8e50", // Methods of Vocabulary Development
      "5b95d9ed-8422-472b-ab41-8ffa3f290a38", // Study Skills and Note taking
      "899e6f21-ff82-4fcb-b1fc-a48cf066257e", // Research Methodology and The Term Paper
    ],
  },
];
