from datetime import date
from django.core.management.base import BaseCommand
from schemes.models import Scheme


VERIFIED_SCHEMES = [
    {
        "name": "Ayushman Bharat Pradhan Mantri Jan Arogya Yojana (AB PM-JAY)",
        "slug": "ayushman-bharat-pm-jay",
        "short_description": (
            "Flagship public health assurance scheme offering up to ₹5 lakh per family per year "
            "for secondary and tertiary care hospitalization across empanelled hospitals."
        ),
        "description": (
            "Ayushman Bharat Pradhan Mantri Jan Arogya Yojana (AB PM-JAY), implemented by the "
            "National Health Authority (NHA), provides cashless and paperless hospitalization cover "
            "up to ₹5,00,000 per eligible family per year across empanelled public and private hospitals "
            "in India. Pre-existing conditions are covered from day one, along with up to 3 days of "
            "pre-hospitalization and 15 days of post-hospitalization expenses."
        ),
        "objectives": [
            "Reduce catastrophic out-of-pocket hospitalization spending for vulnerable families.",
            "Provide portable cashless secondary and tertiary treatment across India.",
            "Cover diagnostics, medicines, implants, and surgical packages at empanelled hospitals.",
        ],
        "department": "National Health Authority (NHA), Ministry of Health and Family Welfare",
        "category": "Health Insurance",
        "government_level": "Central",
        "applicable_states": ["All States & UTs"],
        "main_benefit": "Up to ₹5,00,000 per family per year cashless hospital cover",
        "benefits": [
            "₹5,00,000 annual health cover per eligible family across empanelled hospitals.",
            "No cap on family size, age, or gender for SECC-2011 eligible households.",
            "Covers pre-existing diseases from day one with 3 days pre- and 15 days post-hospitalization.",
            "Cashless treatment across government and empanelled private hospitals nationwide.",
        ],
        "eligibility_summary": "Eligible households under SECC-2011 rural deprivation / urban occupation criteria (verified on NHA portal).",
        "eligibility_description": (
            "Household eligibility is determined by Socio-Economic Caste Census (SECC-2011) rural deprivation "
            "criteria or 11 listed urban occupational categories (such as street vendors, construction workers, "
            "domestic workers, sanitation workers, transport workers, and artisans), or eligible state-mapped ration categories."
        ),
        "who_can_apply": [
            "Rural households meeting SECC-2011 deprivation criteria (e.g., kucha house, landless manual labor, SC/ST households without adult earning member).",
            "Urban worker households in the 11 NHA-listed occupational groups.",
            "All senior citizens aged 70+ are additionally covered under the Ayushman Vay Vandana expansion.",
        ],
        "exclusions": [
            "Households not listed in SECC-2011 / state-approved beneficiary databases (unless aged 70+).",
        ],
        "eligibility_rules": {
            "applicable_states": ["All"],
            "gender": "all",
            "preferred_goals": ["insurance", "general_health"],
            "requires_manual_verification": True,
            "manual_verification_note": (
                "Official eligibility depends on SECC-2011 / Ration Card / Beneficiary database verification "
                "using mobile number or Family ID on beneficiary.nha.gov.in."
            ),
        },
        "required_documents": [
            "Aadhaar Card (for identity and e-KYC verification)",
            "Ration Card or Samagra / Family ID (for family mapping)",
            "Active mobile number linked to Aadhaar for OTP",
        ],
        "application_process": [
            "Open the official NHA Beneficiary Portal (beneficiary.nha.gov.in) or download the official Ayushman App.",
            "Log in with your mobile number via OTP verification.",
            "Search your name by State, District, Ration Card, or Family ID to check whether your family appears in the verified beneficiary list.",
            "Complete Aadhaar e-KYC online or visit the nearest Common Service Centre (CSC) / Ayushman Mitra desk at an empanelled hospital.",
            "Download your verified Ayushman Card free of cost.",
        ],
        "application_url": "https://beneficiary.nha.gov.in/",
        "official_source_url": "https://pmjay.gov.in/",
        "source_name": "National Health Authority (pmjay.gov.in / beneficiary.nha.gov.in)",
        "faqs": [
            {
                "q": "Is there any fee to make an Ayushman Bharat card?",
                "a": "No. Enrollment verification and Ayushman card generation on beneficiary.nha.gov.in and Ayushman Mitra desks are free.",
            },
            {
                "q": "Are pre-existing illnesses covered?",
                "a": "Yes. Pre-existing conditions are covered from day one under PM-JAY.",
            },
        ],
        "verification_status": "Verified from official government portal",
        "last_verified_at": date(2026, 12, 20),
    },
    {
        "name": "Ayushman Vay Vandana Card (AB PM-JAY 70+ Senior Citizen Cover)",
        "slug": "ayushman-vay-vandana-70-plus",
        "short_description": (
            "Universal ₹5 lakh annual cashless health cover for all Indian senior citizens aged 70 years "
            "and above, irrespective of socio-economic status."
        ),
        "description": (
            "Under the expansion of AB PM-JAY, every senior citizen aged 70 years and above is eligible "
            "for the Ayushman Vay Vandana Card providing ₹5,00,000 per year of cashless hospitalization "
            "cover regardless of income level. Existing PM-JAY families with 70+ seniors get an exclusive "
            "top-up cover up to ₹5 lakh per year for the senior member(s)."
        ),
        "objectives": [
            "Ensure universal secondary and tertiary health cover for citizens aged 70 and above.",
            "Remove income ceilings so senior citizens do not require BPL/income certificates.",
        ],
        "department": "National Health Authority (NHA), Ministry of Health and Family Welfare",
        "category": "Senior Citizen Healthcare",
        "government_level": "Central",
        "applicable_states": ["All States & UTs"],
        "main_benefit": "₹5,00,000 per year universal cashless hospital cover (no income cap)",
        "benefits": [
            "₹5,00,000 annual cashless cover across empanelled hospitals without income restrictions.",
            "Covers ~2,000+ secondary and tertiary medical packages with day-one pre-existing disease cover.",
            "Additional ₹5 lakh top-up if the family is already covered under AB PM-JAY.",
        ],
        "eligibility_summary": "All Indian citizens aged 70 years and older verified via Aadhaar date of birth.",
        "eligibility_description": (
            "Any citizen aged 70 years or above (as verified by Aadhaar date of birth) is eligible "
            "irrespective of family income. Senior citizens already covered by CGHS, ECHS, or CAPF "
            "must choose between retaining their existing public scheme or opting into AB PM-JAY; "
            "those with private insurance or ESIC remain eligible."
        ),
        "who_can_apply": [
            "All senior citizens aged 70 years and above residing in India.",
            "Seniors with private health insurance or ESIC coverage are also eligible.",
        ],
        "exclusions": [
            "Citizens below 70 years of age.",
            "Beneficiaries choosing to retain overlapping CGHS, ECHS, or Ayushman CAPF public schemes instead of switching.",
        ],
        "eligibility_rules": {
            "minimum_age": 70,
            "maximum_age": None,
            "applicable_states": ["All"],
            "gender": "all",
            "preferred_goals": ["senior_citizen", "insurance"],
            "requires_manual_verification": False,
            "manual_verification_note": "If already covered under CGHS/ECHS/CAPF, confirm choice of single public scheme on the portal.",
        },
        "required_documents": [
            "Aadhaar Card (age 70+ verified by Date of Birth)",
            "Aadhaar-linked active mobile number for OTP e-KYC",
        ],
        "application_process": [
            "Visit beneficiary.nha.gov.in or open the official Ayushman App.",
            "Select the Ayushman Vay Vandana / 70+ Senior Citizen registration option.",
            "Authenticate using your mobile number and complete Aadhaar e-KYC.",
            "Download the Ayushman Vay Vandana Card once generated, or take assistance at a local CSC / empanelled hospital Ayushman Mitra desk.",
        ],
        "application_url": "https://beneficiary.nha.gov.in/",
        "official_source_url": "https://pmjay.gov.in/",
        "source_name": "National Health Authority / PIB Government Release",
        "faqs": [
            {
                "q": "Is an income certificate needed for the 70+ Vay Vandana card?",
                "a": "No. The 70+ senior citizen cover is universal regardless of socio-economic or income status.",
            }
        ],
        "verification_status": "Verified from official government portal",
        "last_verified_at": date(2026, 12, 20),
    },
    {
        "name": "Janani Suraksha Yojana (JSY)",
        "slug": "janani-suraksha-yojana",
        "short_description": (
            "National Health Mission safe motherhood scheme providing conditional cash assistance and "
            "free institutional delivery care to reduce maternal and neonatal mortality."
        ),
        "description": (
            "Janani Suraksha Yojana (JSY) is a centrally sponsored safe motherhood intervention under the "
            "National Health Mission (NHM). It encourages pregnant women—especially from BPL, SC, ST, "
            "and Low Performing States such as Madhya Pradesh—to deliver in government or accredited private health facilities."
        ),
        "objectives": [
            "Reduce maternal and infant mortality by encouraging institutional deliveries.",
            "Provide financial delivery assistance and ASHA facilitation support.",
        ],
        "department": "National Health Mission (NHM), Ministry of Health and Family Welfare",
        "category": "Maternity and Child Healthcare",
        "government_level": "Central",
        "applicable_states": ["All States & UTs"],
        "main_benefit": "Institutional delivery cash assistance (MP: ₹1,400 rural / ₹1,000 urban) + free hospital delivery",
        "benefits": [
            "Direct bank transfer cash assistance after institutional delivery (in MP: ₹1,400 rural / ₹1,000 urban).",
            "Free delivery, hospital stay, and essential maternal care at public health institutions.",
            "ASHA worker facilitation and transport assistance support where eligible.",
        ],
        "eligibility_summary": "Pregnant women delivering in government or accredited private facilities (priority BPL/LPS states incl. MP).",
        "eligibility_description": (
            "Women undergoing institutional delivery at a government health center or accredited private hospital. "
            "In Low Performing States (including Madhya Pradesh), support covers pregnant women broadly under state norms, "
            "while High Performing States prioritize BPL, SC, and ST pregnant women."
        ),
        "who_can_apply": [
            "Pregnant women registered with an ANM / ASHA or government health centre.",
            "In Madhya Pradesh, BPL/Antyodaya and eligible institutional-delivery mothers.",
        ],
        "exclusions": [
            "Non-pregnant applicants and deliveries outside accredited/government institutions (except under specified home-delivery exception rules).",
        ],
        "eligibility_rules": {
            "gender": "female",
            "minimum_age": 18,
            "applicable_states": ["All"],
            "preferred_goals": ["maternity"],
            "requires_manual_verification": True,
            "manual_verification_note": "Maternity registration (MCP card) and institutional delivery verification at a government/accredited center are required.",
        },
        "required_documents": [
            "Aadhaar Card / Identity Proof",
            "Mother & Child Protection (MCP) / JSY Registration Card",
            "BPL / Antyodaya / Caste Certificate (where applicable under state norms)",
            "Mother's Bank Passbook for Direct Benefit Transfer (DBT)",
            "Hospital Institutional Delivery Certificate",
        ],
        "application_process": [
            "Register pregnancy at the nearest Anganwadi Centre, Primary Health Centre (PHC), or through an ASHA worker to receive your MCP/JSY card.",
            "Ensure bank account and identity details are linked during antenatal checkups.",
            "Deliver at a government hospital or JSY-accredited private health institution.",
            "Submit the delivery certificate to the health facility / ASHA coordinator for DBT release.",
        ],
        "application_url": "https://nhm.gov.in/",
        "official_source_url": "https://mohfw.gov.in/",
        "source_name": "Ministry of Health & Family Welfare / National Health Mission",
        "faqs": [
            {
                "q": "Where do I register for Janani Suraksha Yojana?",
                "a": "Register through your local ASHA worker, Anganwadi Centre, or government PHC/CHC during pregnancy.",
            }
        ],
        "verification_status": "Verified from official government portal",
        "last_verified_at": date(2026, 12, 20),
    },
    {
        "name": "Pradhan Mantri Matru Vandana Yojana (PMMVY)",
        "slug": "pradhan-mantri-matru-vandana-yojana",
        "short_description": (
            "Centrally sponsored maternity benefit providing partial cash wage compensation to pregnant "
            "and lactating women for first child (and second child if girl under Mission Shakti)."
        ),
        "description": (
            "Implemented by the Ministry of Women and Child Development under the National Food Security Act, "
            "PMMVY provides Direct Benefit Transfer maternity financial assistance to improve nutrition and "
            "health-seeking behavior among pregnant women and lactating mothers."
        ),
        "objectives": [
            "Provide partial wage-loss compensation so pregnant mothers can rest before and after delivery.",
            "Encourage early antenatal registration and child immunization.",
        ],
        "department": "Ministry of Women and Child Development (MWCD)",
        "category": "Maternity and Child Healthcare",
        "government_level": "Central",
        "applicable_states": ["All States & UTs"],
        "main_benefit": "Direct bank transfer cash maternity assistance for eligible mothers",
        "benefits": [
            "Conditional cash transfer (DBT) credited directly to the mother's bank/post office account.",
            "Covers first live child and expanded second-child girl birth benefit under Mission Shakti.",
        ],
        "eligibility_summary": "Pregnant women & lactating mothers meeting income/social eligibility rules (non-govt employees).",
        "eligibility_description": (
            "Pregnant women and lactating mothers (excluding regular Central/State Government or PSU employees "
            "receiving similar paid maternity benefits) who meet scheme socio-economic criteria for first child or second girl child."
        ),
        "who_can_apply": [
            "Pregnant and lactating women from eligible low-income / vulnerable categories.",
            "Women not in regular Central/State Government or PSU paid-maternity service.",
        ],
        "exclusions": [
            "Regular employees of Central Government, State Governments, or PSUs receiving paid maternity leave benefits.",
        ],
        "eligibility_rules": {
            "gender": "female",
            "minimum_age": 18,
            "applicable_states": ["All"],
            "preferred_goals": ["maternity"],
            "requires_manual_verification": True,
            "manual_verification_note": "Verify child-order eligibility, LMP/delivery registration timeline, and category documents at your Anganwadi or pmmvy.wcd.gov.in.",
        },
        "required_documents": [
            "Aadhaar Card of Beneficiary",
            "Mother & Child Protection (MCP) Card",
            "Bank / Post Office Account Passbook linked with Aadhaar",
            "Eligibility category document (e.g., BPL/ration/income/e-Shram/PM-JAY proof as applicable)",
        ],
        "application_process": [
            "Register pregnancy at the nearest Anganwadi Centre / ASHA / Urban Health Centre within stipulated timelines.",
            "Access the official PMMVY Citizen Portal (pmmvy.wcd.gov.in) or submit the physical registration with MCP card details via your Anganwadi worker.",
            "Complete required antenatal checkups and child immunization milestones to receive installments via DBT.",
        ],
        "application_url": "https://pmmvy.wcd.gov.in/",
        "official_source_url": "https://www.myscheme.gov.in/",
        "source_name": "Ministry of Women and Child Development / myScheme",
        "faqs": [],
        "verification_status": "Verified from official government portal",
        "last_verified_at": date(2026, 12, 20),
    },
    {
        "name": "Rashtriya Bal Swasthya Karyakram (RBSK)",
        "slug": "rashtriya-bal-swasthya-karyakram",
        "short_description": (
            "Free early screening and medical/surgical treatment for children aged 0 to 18 years covering "
            "birth defects, deficiencies, diseases, and developmental delays."
        ),
        "description": (
            "Rashtriya Bal Swasthya Karyakram (RBSK) under NHM provides systematic child health screening "
            "and free follow-up medical and surgical care across the '4 Ds' (Defects at birth, Deficiencies, "
            "Diseases, and Developmental delays including disabilities) at District Early Intervention Centres (DEIC) "
            "and linked tertiary hospitals."
        ),
        "objectives": [
            "Early detection of health conditions and birth defects in newborns and school children.",
            "Provide zero-cost tertiary management and surgeries through DEICs.",
        ],
        "department": "National Health Mission (NHM), Ministry of Health and Family Welfare",
        "category": "Maternity and Child Healthcare",
        "government_level": "Central",
        "applicable_states": ["All States & UTs"],
        "main_benefit": "Free health screening & specialist surgical treatment for children (0–18 yrs)",
        "benefits": [
            "Free screening by Mobile Health Teams at Anganwadis and Government/Aided Schools.",
            "Free tertiary care & surgeries (including congenital heart disease, clubfoot, cleft lip, neural tube defects) via DEIC.",
        ],
        "eligibility_summary": "All children from birth to 18 years (newborns, Anganwadi children 0–6 yrs, Govt/aided school students 6–18 yrs).",
        "eligibility_description": (
            "Covers all newborns delivered at public health facilities or homes, preschool children up to 6 years "
            "enrolled at Anganwadi Centres, and students up to 18 years enrolled in Classes 1 to 12 in Government and Government-aided schools."
        ),
        "who_can_apply": [
            "Parents/guardians of any child aged 0–18 years matching public birth/Anganwadi/Govt-aided school enrollment.",
        ],
        "exclusions": [
            "Individuals aged above 18 years.",
        ],
        "eligibility_rules": {
            "minimum_age": 0,
            "maximum_age": 18,
            "applicable_states": ["All"],
            "gender": "all",
            "preferred_goals": ["child_health", "general_health"],
            "requires_manual_verification": False,
        },
        "required_documents": [
            "Child's Birth Certificate / Hospital Discharge Slip or School/Anganwadi Enrollment Detail",
            "Parent/Guardian Identity Proof (Aadhaar)",
        ],
        "application_process": [
            "Screening is carried out automatically at public delivery points, Anganwadi Centres, and Government/Government-aided schools by RBSK Mobile Health Teams.",
            "If a child has a birth defect or health issue outside screening dates, visit the District Early Intervention Centre (DEIC) at your District Hospital.",
            "Obtain a referral card from the DEIC/RBSK coordinator for free specialist care or surgery at linked hospitals.",
        ],
        "application_url": "https://rbsk.mohfw.gov.in/",
        "official_source_url": "https://nhm.gov.in/",
        "source_name": "Ministry of Health & Family Welfare (RBSK / NHM)",
        "faqs": [],
        "verification_status": "Verified from official government portal",
        "last_verified_at": date(2026, 12, 20),
    },
    {
        "name": "Rashtriya Kishor Swasthya Karyakram (RKSK)",
        "slug": "rashtriya-kishor-swasthya-karyakram",
        "short_description": (
            "National adolescent health program providing free clinical counselling, nutrition support, "
            "anemia care, and mental health services for youth aged 10 to 19 years."
        ),
        "description": (
            "Rashtriya Kishor Swasthya Karyakram (RKSK) reaches adolescents aged 10–19 years in both rural "
            "and urban areas through Adolescent Friendly Health Clinics (AFHCs / Saathiya clinics), peer "
            "educators, and community outreach covering nutrition, mental health, anemia, reproductive health, and substance misuse prevention."
        ),
        "objectives": [
            "Improve adolescent nutrition and prevent iron-deficiency anemia.",
            "Provide confidential adolescent counselling and clinical checkups at public health clinics.",
        ],
        "department": "National Health Mission (NHM), Ministry of Health and Family Welfare",
        "category": "General Healthcare",
        "government_level": "Central",
        "applicable_states": ["All States & UTs"],
        "main_benefit": "Free adolescent checkups, nutrition & confidential counselling at AFHCs (Ages 10–19)",
        "benefits": [
            "Free clinical consultations & weekly iron-folic acid supplementation for adolescents.",
            "Confidential counselling at Adolescent Friendly Health Clinics (AFHC) for mental wellness, nutrition & reproductive health.",
        ],
        "eligibility_summary": "All adolescents aged 10 to 19 years across rural and urban India.",
        "eligibility_description": (
            "Covers both boys and girls aged 10 to 19 years across rural and urban areas, whether in school or out of school, married or unmarried."
        ),
        "who_can_apply": [
            "Any adolescent aged 10–19 years visiting a Government Health Centre / AFHC or school outreach camp.",
        ],
        "exclusions": [
            "Persons outside the 10–19 years age bracket.",
        ],
        "eligibility_rules": {
            "minimum_age": 10,
            "maximum_age": 19,
            "applicable_states": ["All"],
            "gender": "all",
            "preferred_goals": ["general_health", "child_health"],
            "requires_manual_verification": False,
        },
        "required_documents": [
            "No complex paperwork required; bring basic age/school ID or Aadhaar if requested at the AFHC clinic.",
        ],
        "application_process": [
            "Visit the nearest Adolescent Friendly Health Clinic (AFHC) at a Community Health Centre (CHC) or District Hospital.",
            "Participate in school or Village Health, Sanitation and Nutrition Day (VHSND) adolescent outreach camps.",
            "Speak with the clinic counsellor or doctor for free guidance, screening, and supplements.",
        ],
        "application_url": "https://nhm.gov.in/",
        "official_source_url": "https://mohfw.gov.in/",
        "source_name": "Ministry of Health & Family Welfare / National Health Mission",
        "faqs": [],
        "verification_status": "Verified from official government portal",
        "last_verified_at": date(2026, 12, 20),
    },
    {
        "name": "Niramaya Health Insurance Scheme (The National Trust)",
        "slug": "niramaya-national-trust-disability",
        "short_description": (
            "Dedicated health insurance scheme for persons with Autism, Cerebral Palsy, Intellectual "
            "Disability, and Multiple Disabilities—covering OPD, therapies, surgeries, and hospitalization."
        ),
        "description": (
            "Administered by The National Trust (Department of Empowerment of Persons with Disabilities, "
            "Ministry of Social Justice & Empowerment), Niramaya offers affordable health insurance coverage "
            "up to ₹1,00,000 across OPD, regular therapy, medicines, corrective surgeries, and hospitalization, "
            "with no upper age limit and no income ceiling."
        ),
        "objectives": [
            "Provide tailored health protection including therapies and corrective procedures for persons with developmental disabilities.",
            "Eliminate income or age barriers for enrollment under the National Trust Act.",
        ],
        "department": "The National Trust, Ministry of Social Justice and Empowerment",
        "category": "Disability Support",
        "government_level": "Central",
        "applicable_states": ["All States & UTs"],
        "main_benefit": "Up to ₹1,00,000 annual health & therapy cover (no age limit or income ceiling)",
        "benefits": [
            "Health coverage up to ₹1,00,000 including hospitalization, OPD treatment, medicines, and therapies.",
            "No age limit and no family income ceiling; BPL applicants receive subsidized/zero enrollment fee.",
            "Single premium across age bands and no pre-insurance medical tests.",
        ],
        "eligibility_summary": "Persons with Autism, Cerebral Palsy, Intellectual Disability, or Multiple Disabilities holding UDID / Disability Certificate.",
        "eligibility_description": (
            "Open to any person with a disability covered under the National Trust Act (Autism, Cerebral Palsy, "
            "Mental Retardation / Intellectual Disability, Multiple Disabilities) holding a valid Disability Certificate and UDID."
        ),
        "who_can_apply": [
            "Persons with Autism, Cerebral Palsy, Intellectual Disability, or Multiple Disabilities of any age.",
        ],
        "exclusions": [
            "Applicants without a valid Disability Certificate / UDID for the covered National Trust disabilities.",
        ],
        "eligibility_rules": {
            "requires_disability": True,
            "applicable_states": ["All"],
            "gender": "all",
            "preferred_goals": ["insurance", "general_health"],
            "requires_manual_verification": True,
            "manual_verification_note": "Valid UDID card and Disability Certificate under the National Trust Act categories are verified during enrollment.",
        },
        "required_documents": [
            "Valid Disability Certificate & UDID Card / Enrolment Number",
            "Address Proof and Applicant Passport-size Photo",
            "BPL Certificate or Income Proof (only if applying for BPL fee exemption)",
            "Bank Account details of Beneficiary / Legal Guardian",
        ],
        "application_process": [
            "Visit the official National Trust portal (nationaltrust.nic.in) or contact a Registered Organization (RO) in your district.",
            "Submit the Niramaya application form with your UDID card, Disability Certificate, and photo.",
            "After verification and applicable fee payment (if non-BPL), download the Niramaya Health Card.",
        ],
        "application_url": "https://nationaltrust.nic.in/",
        "official_source_url": "https://www.myscheme.gov.in/",
        "source_name": "The National Trust / myScheme Official Portal",
        "faqs": [],
        "verification_status": "Verified from official government portal",
        "last_verified_at": date(2026, 12, 20),
    },
    {
        "name": "Rashtriya Arogya Nidhi (RAN)",
        "slug": "rashtriya-arogya-nidhi",
        "short_description": (
            "Central financial assistance for Below Poverty Line (BPL) patients suffering from "
            "major life-threatening diseases receiving treatment at designated government hospitals."
        ),
        "description": (
            "Rashtriya Arogya Nidhi (RAN), operated by the Ministry of Health and Family Welfare, provides "
            "one-time financial grants released directly to the Medical Superintendent of designated Government "
            "hospitals or Regional Cancer Centres for BPL patients suffering from life-threatening conditions."
        ),
        "objectives": [
            "Support poor patients facing major surgeries or life-threatening diseases (cardiac, renal, cancer, etc.) when free care is unavailable.",
        ],
        "department": "Ministry of Health and Family Welfare (MoHFW)",
        "category": "Financial Assistance",
        "government_level": "Central",
        "applicable_states": ["All States & UTs"],
        "main_benefit": "One-time financial grant paid to government hospital for life-threatening illness treatment",
        "benefits": [
            "Direct financial grant paid to the treating Government super-specialty hospital / Regional Cancer Centre.",
            "Covers major medical procedures and costly drugs for severe life-threatening conditions.",
        ],
        "eligibility_summary": "BPL / very low-income patients treating life-threatening diseases at designated government hospitals (non-Govt employees).",
        "eligibility_description": (
            "Patients belonging to BPL families suffering from specified life-threatening diseases taking treatment at designated Government Hospitals. "
            "Regular Central/State Government or PSU employees and their dependents are not eligible."
        ),
        "who_can_apply": [
            "BPL cardholders undergoing treatment at super-specialty government hospitals (e.g., AIIMS / State Medical Colleges).",
        ],
        "exclusions": [
            "Regular employees of Central/State Governments or PSUs and their dependents.",
            "Treatment at private hospitals not falling under government hospital RAN guidelines.",
        ],
        "eligibility_rules": {
            "maximum_annual_income": 125000,
            "applicable_states": ["All"],
            "gender": "all",
            "preferred_goals": ["general_health"],
            "requires_manual_verification": True,
            "manual_verification_note": "Requires Medical Superintendent cost estimate certificate and verified BPL/income status at a designated government hospital.",
        },
        "required_documents": [
            "Application Proforma signed by the Treating Doctor & countersigned by Hospital Medical Superintendent",
            "Valid BPL Card / Verified Income Certificate",
            "Estimated treatment cost certificate from the Government Hospital",
            "Identity Proof (Aadhaar) and Ration Card",
        ],
        "application_process": [
            "Obtain a treatment cost estimate certificate from your treating physician at the Government Hospital (such as AIIMS Bhopal or State Medical College).",
            "Attach your BPL/income certificate and Ration Card to the RAN application form.",
            "Have the Medical Superintendent forward the application to MoHFW / State Illness Assistance Fund.",
            "Approved funds are released directly to the hospital account.",
        ],
        "application_url": "https://mohfw.gov.in/",
        "official_source_url": "https://www.myscheme.gov.in/",
        "source_name": "Ministry of Health & Family Welfare / myScheme",
        "faqs": [],
        "verification_status": "Verified from official government portal",
        "last_verified_at": date(2026, 12, 20),
    },
    {
        "name": "Madhya Pradesh Deendayal Antyodaya Upchar Yojana",
        "slug": "mp-deendayal-antyodaya-upchar-yojana",
        "short_description": (
            "Madhya Pradesh state assistance providing free medical investigations, medicines, and "
            "hospitalization support up to ₹20,000–₹30,000/year for BPL and registered worker families."
        ),
        "description": (
            "Launched by the Government of Madhya Pradesh, Deendayal Antyodaya Upchar Yojana ensures free "
            "diagnostic investigations, medicines, and hospitalization care in government hospitals across "
            "Madhya Pradesh for BPL, primitive tribal groups, and registered unorganized/construction worker families."
        ),
        "objectives": [
            "Provide cashless hospital treatment, diagnostic tests, and medicines in MP public hospitals for poor families.",
        ],
        "department": "Department of Public Health and Medical Education, Government of Madhya Pradesh",
        "category": "Financial Assistance",
        "government_level": "State",
        "applicable_states": ["Madhya Pradesh"],
        "main_benefit": "Up to ₹20,000/year (₹30,000 for serious illnesses) free treatment in MP government hospitals",
        "benefits": [
            "Annual medical care support up to ₹20,000 (enhanced up to ₹30,000 for serious conditions) per family in MP government hospitals.",
            "Covers diagnostic pathology/imaging tests, indoor hospitalization, and medicines.",
        ],
        "eligibility_summary": "Madhya Pradesh residents holding BPL card, Nirman Shramik card, or from primitive tribal groups.",
        "eligibility_description": (
            "Permanent residents of Madhya Pradesh holding a valid BPL ration card, Nirman Shramik / Mukhya Mantri "
            "Mazdoor Suraksha card, or belonging to notified primitive tribal groups."
        ),
        "who_can_apply": [
            "Madhya Pradesh BPL families and registered laborer cardholders.",
        ],
        "exclusions": [
            "Non-residents of Madhya Pradesh.",
        ],
        "eligibility_rules": {
            "applicable_states": ["Madhya Pradesh"],
            "gender": "all",
            "preferred_goals": ["general_health", "insurance"],
            "requires_manual_verification": True,
            "manual_verification_note": "Verify Samagra ID / BPL Family Card or Labor Card at any MP government district hospital or health.mp.gov.in.",
        },
        "required_documents": [
            "Madhya Pradesh BPL / Antyodaya Card or Labor Welfare Card",
            "Samagra ID & Aadhaar Card",
            "Deendayal Upchar Card (if issued)",
        ],
        "application_process": [
            "Visit any Government District Hospital or Government Medical College hospital (such as Hamidia / JP Hospital Bhopal) with your BPL/Samagra card.",
            "Register at the hospital assistance / Deendayal desk to receive cashless tests and inpatient care.",
        ],
        "application_url": "https://health.mp.gov.in/",
        "official_source_url": "https://www.mp.gov.in/",
        "source_name": "Department of Public Health & Medical Education, MP",
        "faqs": [],
        "verification_status": "Verified from official government portal",
        "last_verified_at": date(2026, 12, 20),
    },
    {
        "name": "Madhya Pradesh Mukhyamantri Bal Hriday Upchar Yojana",
        "slug": "mp-mukhyamantri-bal-hriday-upchar",
        "short_description": (
            "Madhya Pradesh state scheme funding complete cardiac evaluation and free heart surgery "
            "for children aged 0 to 15 years suffering from congenital or critical heart diseases."
        ),
        "description": (
            "Implemented by the Public Health and Family Welfare Department of Madhya Pradesh (often coordinated "
            "with RBSK District Early Intervention Centres), this scheme provides complete financial coverage for "
            "life-saving pediatric cardiac surgeries at empanelled hospitals for children aged 0–15 years."
        ),
        "objectives": [
            "Eliminate financial barriers for children needing pediatric congenital heart surgery in Madhya Pradesh.",
        ],
        "department": "Public Health and Family Welfare Department, Government of Madhya Pradesh",
        "category": "Maternity and Child Healthcare",
        "government_level": "State",
        "applicable_states": ["Madhya Pradesh"],
        "main_benefit": "100% funded heart surgery & hospital care for MP children aged 0–15 years",
        "benefits": [
            "Full surgical and hospitalization expense coverage at empanelled cardiac centers.",
            "Coordinated follow-up and diagnostic evaluation through the Chief Medical & Health Officer (CMHO) / RBSK desk.",
        ],
        "eligibility_summary": "Children aged 0–15 years residing in Madhya Pradesh diagnosed with covered heart defects.",
        "eligibility_description": (
            "Children between 0 and 15 years of age who are residents of Madhya Pradesh and diagnosed with congenital or designated critical heart ailments requiring surgery."
        ),
        "who_can_apply": [
            "Parents or guardians of children aged 0–15 residing in Madhya Pradesh.",
        ],
        "exclusions": [
            "Non-residents of Madhya Pradesh and individuals aged above 15 years.",
        ],
        "eligibility_rules": {
            "minimum_age": 0,
            "maximum_age": 15,
            "applicable_states": ["Madhya Pradesh"],
            "gender": "all",
            "preferred_goals": ["child_health", "general_health"],
            "requires_manual_verification": True,
            "manual_verification_note": "Pediatric cardiology diagnosis report and MP CMHO / DEIC sanction approval are required.",
        },
        "required_documents": [
            "Child's Age / Birth Proof and MP Residence Proof (Samagra ID)",
            "Pediatric Cardiology Diagnosis & 2D Echo Reports",
            "Income / BPL Certificate (as applicable per CMHO guidelines)",
            "Parent/Guardian Aadhaar Card",
        ],
        "application_process": [
            "Get initial heart screening and echocardiography done at a District Hospital / DEIC (RBSK) center in Madhya Pradesh.",
            "Obtain a treatment cost estimate from an empanelled cardiac hospital.",
            "Submit the medical estimate, residence proof, and application to the District Chief Medical & Health Officer (CMHO) or Civil Surgeon office for sanction.",
        ],
        "application_url": "https://health.mp.gov.in/",
        "official_source_url": "https://www.myscheme.gov.in/",
        "source_name": "MP Health Department / myScheme Official Portal",
        "faqs": [],
        "verification_status": "Verified from official government portal",
        "last_verified_at": date(2026, 12, 20),
    },
    {
        "name": "MP Medical Aid Scheme (Ayushman Bharat 'Niramaya' - MPBOCWWB)",
        "slug": "mp-bocwwb-medical-aid-niramaya",
        "short_description": (
            "Medical financial assistance for registered building & construction workers (aged 18–60) "
            "and their dependents in Madhya Pradesh."
        ),
        "description": (
            "Managed by the Madhya Pradesh Building and Other Construction Workers Welfare Board (MPBOCWWB), "
            "this scheme aligns medical coverage and emergency treatment assistance for active registered construction workers "
            "aged 18 to 60 years in Madhya Pradesh."
        ),
        "objectives": [
            "Protect registered construction workers in Madhya Pradesh against medical emergencies and hospitalization costs.",
        ],
        "department": "MP Building & Other Construction Workers Welfare Board (Labour Dept, MP)",
        "category": "Other Healthcare Benefits",
        "government_level": "State",
        "applicable_states": ["Madhya Pradesh"],
        "main_benefit": "Comprehensive medical & hospitalization aid for registered MP construction workers",
        "benefits": [
            "Hospitalization and medical financial support aligned with Ayushman Bharat Niramaya norms for registered workers and families.",
            "Includes maternity support provisions for registered female workers or wives of registered workers.",
        ],
        "eligibility_summary": "Permanent MP resident registered construction workers aged 18–60 (active board registration).",
        "eligibility_description": (
            "Permanent residents of Madhya Pradesh aged 18 to 60 years who have worked as construction workers for at least 90 days in the preceding year with an active MPBOCWWB registration."
        ),
        "who_can_apply": [
            "Registered Madhya Pradesh building & construction workers aged 18–60 with valid renewal.",
        ],
        "exclusions": [
            "Unregistered workers or persons outside Madhya Pradesh.",
        ],
        "eligibility_rules": {
            "minimum_age": 18,
            "maximum_age": 60,
            "applicable_states": ["Madhya Pradesh"],
            "gender": "all",
            "preferred_goals": ["insurance", "general_health"],
            "requires_manual_verification": True,
            "manual_verification_note": "Active 90-day employment record & MPBOCWWB Shramik card verification required.",
        },
        "required_documents": [
            "Valid MPBOCWWB Construction Worker Identity Card",
            "Aadhaar Card & MP Residence Proof",
            "Bank Account Passbook",
            "Hospital Medical Bills / Estimate",
        ],
        "application_process": [
            "Log in or apply through the Madhya Pradesh Shram Seva / Lok Sewa Guarantee portal or visit the district Labour Welfare office.",
            "Verify your active worker registration card and link your family Samagra ID.",
            "Use the linked Ayushman/Niramaya credentials at empanelled hospitals or submit verified medical claims via the Labour portal.",
        ],
        "application_url": "https://www.myscheme.gov.in/",
        "official_source_url": "https://www.myscheme.gov.in/",
        "source_name": "myScheme Official Portal (MPBOCWWB)",
        "faqs": [],
        "verification_status": "Verified from official government portal",
        "last_verified_at": date(2026, 12, 20),
    },
    {
        "name": "Mukhyamantri Nishulk Aushadhi Vitran Yojana (MP Free Medicines)",
        "slug": "mp-mukhyamantri-nishulk-aushadhi-vitran",
        "short_description": (
            "Free essential generic medicines supplied to all OPD and indoor patients visiting "
            "Madhya Pradesh government hospitals, PHCs, and CHCs."
        ),
        "description": (
            "Under the Mukhyamantri Nishulk Aushadhi Vitran Yojana, all patients visiting public health facilities "
            "in Madhya Pradesh receive free essential generic medicines listed under the state Essential Drugs List "
            "for both outpatient (OPD) and inpatient (IPD) care."
        ),
        "objectives": [
            "Eliminate medicine expenses for patients treated at Madhya Pradesh government clinics and hospitals.",
        ],
        "department": "Department of Public Health and Family Welfare, Government of Madhya Pradesh",
        "category": "Other Healthcare Benefits",
        "government_level": "State",
        "applicable_states": ["Madhya Pradesh"],
        "main_benefit": "100% free essential generic medicines at all MP public health centres & hospitals",
        "benefits": [
            "Zero-cost supply of essential generic medicines for OPD and hospitalized patients in MP government facilities.",
            "Open to all patients visiting government health centres regardless of income.",
        ],
        "eligibility_summary": "All OPD and IPD patients visiting Madhya Pradesh government hospitals and health centres.",
        "eligibility_description": (
            "Available universally to all patients prescribed listed essential medicines at any government Sub-Centre, PHC, CHC, Civil Hospital, District Hospital, or Medical College in Madhya Pradesh."
        ),
        "who_can_apply": [
            "Any patient with a valid OPD/IPD prescription from a Madhya Pradesh government doctor.",
        ],
        "exclusions": [
            "Prescriptions from private hospitals outside the public hospital pharmacy network.",
        ],
        "eligibility_rules": {
            "applicable_states": ["Madhya Pradesh"],
            "gender": "all",
            "preferred_goals": ["general_health"],
            "requires_manual_verification": False,
        },
        "required_documents": [
            "Valid OPD/IPD Prescription Slip issued by an MP Government Health Centre / Hospital",
        ],
        "application_process": [
            "Visit any Madhya Pradesh government PHC, CHC, District Hospital (e.g., JP Hospital Bhopal), or Medical College.",
            "Consult the government physician and obtain your official OPD/IPD prescription slip.",
            "Collect prescribed essential medicines free of cost at the hospital's Nishulk Aushadhi counter.",
        ],
        "application_url": "https://health.mp.gov.in/",
        "official_source_url": "https://www.mp.gov.in/",
        "source_name": "Department of Public Health & Family Welfare, MP",
        "faqs": [],
        "verification_status": "Verified from official government portal",
        "last_verified_at": date(2026, 12, 20),
    },
]


LOGO_BY_SLUG = {
    "ayushman-bharat-pm-jay": "/scheme-logos/pmjay-logo.png",
    "ayushman-vay-vandana-70-plus": "/scheme-logos/pmjay-logo.png",
    "janani-suraksha-yojana": "/scheme-logos/nhm-official.jpg",
    "pradhan-mantri-matru-vandana-yojana": "/scheme-logos/india-emblem.png",
    "rashtriya-bal-swasthya-karyakram": "/scheme-logos/nhm-official.jpg",
    "rashtriya-kishor-swasthya-karyakram": "/scheme-logos/nhm-official.jpg",
    "niramaya-national-trust-disability": "/scheme-logos/india-emblem.png",
    "rashtriya-arogya-nidhi": "/scheme-logos/nhm-official.png",
    "mp-deendayal-antyodaya-upchar-yojana": "/scheme-logos/mp-health-logo.png",
    "mp-mukhyamantri-bal-hriday-upchar": "/scheme-logos/mp-health-logo.png",
    "mp-bocwwb-medical-aid-niramaya": "/scheme-logos/mp-health-logo.png",
    "mp-mukhyamantri-nishulk-aushadhi-vitran": "/scheme-logos/mp-health-logo.png",
}


def ensure_verified_schemes_seeded():
    """Idempotently populate verified government healthcare schemes."""
    for entry in VERIFIED_SCHEMES:
        payload = {**entry, "logo_url": LOGO_BY_SLUG.get(entry["slug"], "/scheme-logos/india-emblem.png")}
        Scheme.objects.update_or_create(slug=entry["slug"], defaults=payload)


class Command(BaseCommand):
    help = "Seed verified Government Healthcare Schemes from official national and MP sources."

    def handle(self, *args, **options):
        ensure_verified_schemes_seeded()
        count = Scheme.objects.filter(is_active=True).count()
        self.stdout.write(self.style.SUCCESS(f"Seeded/verified {count} government healthcare schemes."))
