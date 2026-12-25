import threading

from django.core.management.base import BaseCommand
from django.db import transaction
from navigator.models import (
    Doctor,
    Facility,
    LabTestCatalog,
    MedicalProcedure,
    MedicationOption,
    TreatmentCostDataset,
)

_SEED_LOCK = threading.Lock()

SAMPLE_PROCEDURES = [
    {
        "name": "Knee MRI (Without Contrast)",
        "category": "Imaging",
        "cpt_code": "73721",
        "description": "Magnetic resonance imaging of the knee joint to evaluate ligaments, meniscus, or cartilage.",
        "hospital_avg_cost": 7800.00,
        "outpatient_center_avg_cost": 3100.00,
        "telehealth_available": False,
        "coverage_note": "Standalone NABL diagnostic centers in MP Nagar & Arera Colony save 55-65% vs. corporate hospitals.",
    },
    {
        "name": "Brain MRI (With & Without Contrast)",
        "category": "Imaging",
        "cpt_code": "70553",
        "description": "Detailed diagnostic brain scan for migraines, neurological symptoms, or follow-up evaluation.",
        "hospital_avg_cost": 11500.00,
        "outpatient_center_avg_cost": 4900.00,
        "telehealth_available": False,
        "coverage_note": "Verify contrast dye charges and radiologist reporting fee are included in quote.",
    },
    {
        "name": "Abdominal & Pelvic CT Scan",
        "category": "Imaging",
        "cpt_code": "74177",
        "description": "Cross-sectional CT imaging of abdomen and pelvis with contrast.",
        "hospital_avg_cost": 8500.00,
        "outpatient_center_avg_cost": 3600.00,
        "telehealth_available": False,
        "coverage_note": "Freestanding diagnostic centers avoid inpatient/hospital facility surcharges.",
    },
    {
        "name": "Comprehensive Metabolic + Lipid Panel",
        "category": "Lab",
        "cpt_code": "80053",
        "description": "Routine blood chemistry panel checking liver, kidney, electrolytes, glucose, and cholesterol.",
        "hospital_avg_cost": 1950.00,
        "outpatient_center_avg_cost": 600.00,
        "telehealth_available": False,
        "coverage_note": "Home sample collection labs in Bhopal save up to 70% with digital reports in 12 hours.",
    },
    {
        "name": "Colonoscopy (Diagnostic / Screening)",
        "category": "Outpatient Surgery",
        "cpt_code": "45378",
        "description": "Endoscopic examination of the colon performed by a gastroenterologist.",
        "hospital_avg_cost": 21000.00,
        "outpatient_center_avg_cost": 10500.00,
        "telehealth_available": False,
        "coverage_note": "Daycare endoscopy clinics charge significantly lower bed and anesthesia fees.",
    },
    {
        "name": "Echocardiogram (2D Echo)",
        "category": "Imaging",
        "cpt_code": "93306",
        "description": "Ultrasound evaluation of heart valves, chambers, and pumping function.",
        "hospital_avg_cost": 3800.00,
        "outpatient_center_avg_cost": 1500.00,
        "telehealth_available": False,
        "coverage_note": "Outpatient cardiology clinics offer bundled ECG + 2D Echo discounts.",
    },
]

SAMPLE_MEDICATIONS = [
    {
        "brand_name": "Atorva (Branded Statin)",
        "generic_name": "Atorvastatin 20mg (Jan Aushadhi / Generic)",
        "drug_class": "Statin (Cholesterol)",
        "common_uses": "Lowering LDL cholesterol and cardiovascular risk reduction",
        "brand_monthly_cost": 620.00,
        "generic_monthly_cost": 95.00,
        "savings_tip": "Ask your doctor for the generic salt name (Atorvastatin) or check Jan Aushadhi Kendra in Bhopal.",
    },
    {
        "brand_name": "Pan-D / Nexium",
        "generic_name": "Pantoprazole / Esomeprazole Generic",
        "drug_class": "Proton Pump Inhibitor (PPI)",
        "common_uses": "Acid reflux (GERD) and gastritis management",
        "brand_monthly_cost": 480.00,
        "generic_monthly_cost": 85.00,
        "savings_tip": "Standard generic strips provide identical active salt at a fraction of branded cost.",
    },
    {
        "brand_name": "Thyronorm / Synthroid",
        "generic_name": "Levothyroxine Sodium",
        "drug_class": "Thyroid Hormone",
        "common_uses": "Hypothyroidism maintenance therapy",
        "brand_monthly_cost": 260.00,
        "generic_monthly_cost": 70.00,
        "savings_tip": "Always stay consistent with one verified manufacturer once stabilized on TSH levels.",
    },
    {
        "brand_name": "Glycomet-GP (Branded)",
        "generic_name": "Metformin + Glimepiride Generic",
        "drug_class": "Anti-Diabetic Combination",
        "common_uses": "Type 2 diabetes blood sugar control",
        "brand_monthly_cost": 540.00,
        "generic_monthly_cost": 120.00,
        "savings_tip": "90-day pharmacy packs and generic equivalents substantially reduce chronic care spend.",
    },
]

BHOPAL_FACILITIES = [
    {
        "name": "AIIMS Bhopal (All India Institute of Medical Sciences)",
        "facility_type": "hospital",
        "category": "Government / Trust",
        "city": "Bhopal",
        "area": "Saket Nagar",
        "address": "Saket Nagar, AIIMS Campus, Habibganj, Bhopal, MP 462020",
        "latitude": 23.2089,
        "longitude": 77.4596,
        "rating": 4.7,
        "review_count": 4850,
        "accreditation": "NABH & INI",
        "has_24x7_emergency": True,
        "has_icu": True,
        "accepts_cashless_insurance": True,
        "home_sample_collection": False,
        "home_collection_fee": 0,
        "avg_wait_mins": 40,
        "base_cost_multiplier": 0.55,
        "specialties": ["General Medicine", "Cardiology", "Orthopedics", "Neurology", "Pediatrics", "Endocrinology"],
        "services": ["24x7 Trauma & Emergency", "ICU", "Ayushman Bharat", "Super-Specialty OPD", "MRI/CT"],
        "phone": "+91 755 267 2355",
    },
    {
        "name": "Bansal Hospital Bhopal",
        "facility_type": "hospital",
        "category": "Multi-Specialty",
        "city": "Bhopal",
        "area": "Shahpura (Chuna Bhatti)",
        "address": "C-Sector, Shahpura, Bhopal, MP 462016",
        "latitude": 23.2036,
        "longitude": 77.4207,
        "rating": 4.8,
        "review_count": 3210,
        "accreditation": "NABH & NABL",
        "has_24x7_emergency": True,
        "has_icu": True,
        "accepts_cashless_insurance": True,
        "home_sample_collection": False,
        "home_collection_fee": 0,
        "avg_wait_mins": 18,
        "base_cost_multiplier": 1.25,
        "specialties": ["Cardiology", "Orthopedics", "Neurology", "Gynecology", "Oncology"],
        "services": ["24x7 Emergency & Ambulance", "Cardiac ICU", "Cashless Insurance", "Modular OT"],
        "phone": "+91 755 408 6000",
    },
    {
        "name": "Hamidia Hospital (Gandhi Medical College)",
        "facility_type": "hospital",
        "category": "Government / Trust",
        "city": "Bhopal",
        "area": "Royal Market / Sultania Road",
        "address": "Sultania Road, Royal Market, Kohefiza, Bhopal, MP 462001",
        "latitude": 23.2584,
        "longitude": 77.3924,
        "rating": 4.2,
        "review_count": 2940,
        "accreditation": "Gov Teaching Hospital",
        "has_24x7_emergency": True,
        "has_icu": True,
        "accepts_cashless_insurance": True,
        "home_sample_collection": False,
        "home_collection_fee": 0,
        "avg_wait_mins": 45,
        "base_cost_multiplier": 0.50,
        "specialties": ["General Medicine", "Orthopedics", "Surgery", "Pediatrics", "Gynecology"],
        "services": ["24x7 Emergency", "Trauma Unit", "Subsidized Diagnostics", "Ayushman Bharat"],
        "phone": "+91 755 254 0222",
    },
    {
        "name": "Narmada Trauma Centre & Hospital",
        "facility_type": "hospital",
        "category": "Multi-Specialty",
        "city": "Bhopal",
        "area": "Arera Colony",
        "address": "E-3/23, Arera Colony, Near Habibganj Naka, Bhopal, MP 462016",
        "latitude": 23.2185,
        "longitude": 77.4342,
        "rating": 4.6,
        "review_count": 1980,
        "accreditation": "NABH",
        "has_24x7_emergency": True,
        "has_icu": True,
        "accepts_cashless_insurance": True,
        "home_sample_collection": False,
        "home_collection_fee": 0,
        "avg_wait_mins": 15,
        "base_cost_multiplier": 1.10,
        "specialties": ["Orthopedics", "Trauma", "Neurology", "Cardiology", "General Medicine"],
        "services": ["24x7 Trauma & Ambulance", "ICU", "Cashless Insurance", "Physiotherapy"],
        "phone": "+91 755 400 0900",
    },
    {
        "name": "JP Hospital (District Hospital Bhopal)",
        "facility_type": "hospital",
        "category": "Government / Trust",
        "city": "Bhopal",
        "area": "Tulsi Nagar (1250 Quarters)",
        "address": "Link Road No. 2, Tulsi Nagar, Bhopal, MP 462003",
        "latitude": 23.2356,
        "longitude": 77.4112,
        "rating": 4.3,
        "review_count": 1760,
        "accreditation": "NQAS & NABH",
        "has_24x7_emergency": True,
        "has_icu": True,
        "accepts_cashless_insurance": True,
        "home_sample_collection": False,
        "home_collection_fee": 0,
        "avg_wait_mins": 30,
        "base_cost_multiplier": 0.52,
        "specialties": ["General Medicine", "Pediatrics", "Gynecology", "Dermatology", "Ophthalmology"],
        "services": ["24x7 Emergency", "108 Ambulance Hub", "Free OPD & Generic Pharmacy"],
        "phone": "+91 755 255 6812",
    },
    {
        "name": "Chirayu Medical College & Hospital",
        "facility_type": "hospital",
        "category": "Mid-Tier Private",
        "city": "Bhopal",
        "area": "Bairagarh / Indore Highway",
        "address": "Bhainsakhedi, Near Bairagarh, Bhopal-Indore Highway, Bhopal, MP 462030",
        "latitude": 23.2683,
        "longitude": 77.3198,
        "rating": 4.5,
        "review_count": 2110,
        "accreditation": "NABH",
        "has_24x7_emergency": True,
        "has_icu": True,
        "accepts_cashless_insurance": True,
        "home_sample_collection": False,
        "home_collection_fee": 0,
        "avg_wait_mins": 22,
        "base_cost_multiplier": 0.90,
        "specialties": ["Cardiology", "General Medicine", "Orthopedics", "Pulmonology", "Gynecology"],
        "services": ["24x7 Emergency & Ambulance", "ICU", "Cath Lab", "Cashless Insurance"],
        "phone": "+91 755 667 9000",
    },
    {
        "name": "People's Hospital",
        "facility_type": "hospital",
        "category": "Mid-Tier Private",
        "city": "Bhopal",
        "area": "Bhanpur / Karond",
        "address": "People's Campus, Bhanpur Bypass Road, Bhopal, MP 462037",
        "latitude": 23.3075,
        "longitude": 77.4258,
        "rating": 4.4,
        "review_count": 1640,
        "accreditation": "NABH",
        "has_24x7_emergency": True,
        "has_icu": True,
        "accepts_cashless_insurance": True,
        "home_sample_collection": False,
        "home_collection_fee": 0,
        "avg_wait_mins": 25,
        "base_cost_multiplier": 0.85,
        "specialties": ["General Medicine", "Orthopedics", "Dermatology", "ENT", "Dental"],
        "services": ["24x7 Emergency & Ambulance", "ICU", "Cashless Insurance", "MRI/CT"],
        "phone": "+91 755 400 5200",
    },
    {
        "name": "ApolloSAGE Hospital Bhopal",
        "facility_type": "hospital",
        "category": "Multi-Specialty",
        "city": "Bhopal",
        "area": "Bawadiya Kalan",
        "address": "E-8 Extension, Bawadiya Kalan, Near Gulmohar, Bhopal, MP 462039",
        "latitude": 23.1845,
        "longitude": 77.4368,
        "rating": 4.7,
        "review_count": 1390,
        "accreditation": "NABH",
        "has_24x7_emergency": True,
        "has_icu": True,
        "accepts_cashless_insurance": True,
        "home_sample_collection": False,
        "home_collection_fee": 0,
        "avg_wait_mins": 16,
        "base_cost_multiplier": 1.18,
        "specialties": ["Cardiology", "Endocrinology", "Orthopedics", "Neurology", "General Medicine"],
        "services": ["24x7 Emergency & Ambulance", "Modular OT", "Cashless Insurance", "2D Echo"],
        "phone": "+91 755 430 8111",
    },
    {
        "name": "Hajela Hospital",
        "facility_type": "hospital",
        "category": "Mid-Tier Private",
        "city": "Bhopal",
        "area": "Kotra Sultanabad",
        "address": "Geetanjali Complex, Kotra Sultanabad, Bhopal, MP 462003",
        "latitude": 23.2292,
        "longitude": 77.3965,
        "rating": 4.5,
        "review_count": 1120,
        "accreditation": "NABH",
        "has_24x7_emergency": True,
        "has_icu": True,
        "accepts_cashless_insurance": True,
        "home_sample_collection": False,
        "home_collection_fee": 0,
        "avg_wait_mins": 20,
        "base_cost_multiplier": 0.92,
        "specialties": ["General Medicine", "Gynecology", "Surgery", "Orthopedics"],
        "services": ["24x7 Emergency & Ambulance", "ICU", "Cashless Insurance"],
        "phone": "+91 755 277 9555",
    },
    {
        "name": "Bhopal Metro Diagnostics & MRI Center",
        "facility_type": "diagnostic_center",
        "category": "Standalone Diagnostic / Lab",
        "city": "Bhopal",
        "area": "MP Nagar Zone II",
        "address": "Plot 45, Zone II, Maharana Pratap Nagar, Bhopal, MP 462011",
        "latitude": 23.2313,
        "longitude": 77.4337,
        "rating": 4.8,
        "review_count": 1450,
        "accreditation": "NABL",
        "has_24x7_emergency": False,
        "has_icu": False,
        "accepts_cashless_insurance": True,
        "home_sample_collection": True,
        "home_collection_fee": 80.00,
        "avg_wait_mins": 10,
        "base_cost_multiplier": 0.60,
        "specialties": ["Radiology", "Pathology", "Cardiology Diagnostics"],
        "services": ["3T MRI", "CT Scan", "2D Echo", "Home Sample Collection", "Digital Reports"],
        "phone": "+91 755 422 7788",
    },
    {
        "name": "CarePath Bhopal Home Pathology Lab",
        "facility_type": "lab",
        "category": "Standalone Diagnostic / Lab",
        "city": "Bhopal",
        "area": "Arera Colony E-5",
        "address": "E-5/18, Near Bittan Market, Arera Colony, Bhopal, MP 462016",
        "latitude": 23.2118,
        "longitude": 77.4375,
        "rating": 4.9,
        "review_count": 2180,
        "accreditation": "NABL",
        "has_24x7_emergency": False,
        "has_icu": False,
        "accepts_cashless_insurance": False,
        "home_sample_collection": True,
        "home_collection_fee": 0.00,
        "avg_wait_mins": 5,
        "base_cost_multiplier": 0.56,
        "specialties": ["Pathology", "Preventive Health", "Endocrinology Labs"],
        "services": ["Free Home Collection", "Same-Day Digital Report", "Bhopal Doorstep Pickup"],
        "phone": "+91 755 490 1122",
    },
]

BHOPAL_DOCTORS = [
    {
        "name": "Dr. Priya Sharma",
        "specialty": "General Medicine",
        "qualification": "MBBS, MD (Internal Medicine)",
        "experience_years": 11,
        "hospital_name": "AIIMS Bhopal (All India Institute of Medical Sciences)",
        "city": "Bhopal",
        "languages": ["Hindi", "English"],
        "in_clinic_fee": 500.00,
        "video_fee": 399.00,
        "rating": 4.9,
        "available_today": True,
        "next_available_slot": "Today, 4:00 PM",
        "bio": "Preventive medicine, viral fevers, diabetes, and cost-effective diagnostic planning.",
    },
    {
        "name": "Dr. Arjun Mehta",
        "specialty": "Cardiology",
        "qualification": "MBBS, MD, DM (Cardiology)",
        "experience_years": 14,
        "hospital_name": "Bansal Hospital Bhopal",
        "city": "Bhopal",
        "languages": ["Hindi", "English"],
        "in_clinic_fee": 950.00,
        "video_fee": 699.00,
        "rating": 4.8,
        "available_today": True,
        "next_available_slot": "Today, 5:30 PM",
        "bio": "Preventive cardiology, hypertension, ECG/2D Echo interpretation, and cardiac triage.",
    },
    {
        "name": "Dr. Neha Verma",
        "specialty": "Dermatology",
        "qualification": "MBBS, MD (Dermatology)",
        "experience_years": 8,
        "hospital_name": "JP Hospital (District Hospital Bhopal)",
        "city": "Bhopal",
        "languages": ["Hindi", "English"],
        "in_clinic_fee": 450.00,
        "video_fee": 350.00,
        "rating": 4.8,
        "available_today": True,
        "next_available_slot": "Today, 6:15 PM",
        "bio": "Clinical dermatology, eczema, acne, skin allergies, and tele-dermatology consults.",
    },
    {
        "name": "Dr. Rajesh Tiwari",
        "specialty": "Orthopedics",
        "qualification": "MBBS, MS (Ortho)",
        "experience_years": 16,
        "hospital_name": "Narmada Trauma Centre & Hospital",
        "city": "Bhopal",
        "languages": ["Hindi", "English"],
        "in_clinic_fee": 700.00,
        "video_fee": 500.00,
        "rating": 4.7,
        "available_today": True,
        "next_available_slot": "Tomorrow, 10:30 AM",
        "bio": "Joint pain, sports ligament injuries, fracture care, and knee rehabilitation.",
    },
    {
        "name": "Dr. Kavita Saxena",
        "specialty": "Endocrinology",
        "qualification": "MBBS, MD, DM (Endocrinology)",
        "experience_years": 12,
        "hospital_name": "ApolloSAGE Hospital Bhopal",
        "city": "Bhopal",
        "languages": ["Hindi", "English"],
        "in_clinic_fee": 800.00,
        "video_fee": 599.00,
        "rating": 4.9,
        "available_today": True,
        "next_available_slot": "Today, 7:00 PM",
        "bio": "Thyroid, PCOS, diabetes management, and affordable generic therapy optimization.",
    },
    {
        "name": "Dr. Vikram Chauhan",
        "specialty": "General Medicine",
        "qualification": "MBBS, DNB (Family Medicine)",
        "experience_years": 10,
        "hospital_name": "Chirayu Medical College & Hospital",
        "city": "Bhopal",
        "languages": ["Hindi", "English"],
        "in_clinic_fee": 450.00,
        "video_fee": 350.00,
        "rating": 4.6,
        "available_today": True,
        "next_available_slot": "Today, 4:45 PM",
        "bio": "Primary care, chronic illness follow-ups, and affordable diagnostic planning.",
    },
    {
        "name": "Dr. Ananya Dubey",
        "specialty": "Gynecology",
        "qualification": "MBBS, MS (OBG)",
        "experience_years": 13,
        "hospital_name": "Hajela Hospital",
        "city": "Bhopal",
        "languages": ["Hindi", "English"],
        "in_clinic_fee": 650.00,
        "video_fee": 499.00,
        "rating": 4.8,
        "available_today": True,
        "next_available_slot": "Tomorrow, 11:15 AM",
        "bio": "Women's preventive health, prenatal guidance, and hormonal wellness.",
    },
]

SAMPLE_TREATMENTS = [
    {
        "name": "Knee Arthroscopy & Meniscus Repair",
        "category": "Surgery",
        "code": "ORTH-29881",
        "description": "Minimally invasive keyhole surgery to repair torn knee cartilage/meniscus.",
        "base_consultation_fee": 700.00,
        "base_procedure_cost": 58000.00,
        "base_diagnostics_cost": 5500.00,
        "base_medicines_cost": 2800.00,
        "base_followup_cost": 1200.00,
        "typical_stay_days": 1,
        "data_source": "Bhopal NABH Private Tariff & CGHS Package Benchmark",
        "confidence_level": "High",
        "additional_expense_notes": [
            "Pre-op Knee MRI & blood fitness panel (if not already completed)",
            "Knee brace / physiotherapy sessions post-discharge (₹400–₹700 per session)",
            "Follow-up suture removal & orthopedic review after 10 days",
        ],
    },
    {
        "name": "Laparoscopic Cholecystectomy (Gallbladder Removal)",
        "category": "Surgery",
        "code": "SURG-47562",
        "description": "Keyhole surgical removal of the gallbladder for gallstones.",
        "base_consultation_fee": 700.00,
        "base_procedure_cost": 50000.00,
        "base_diagnostics_cost": 4800.00,
        "base_medicines_cost": 3200.00,
        "base_followup_cost": 1000.00,
        "typical_stay_days": 2,
        "data_source": "MP Hospital Inpatient Schedule & Insurance Claims Index",
        "confidence_level": "High",
        "additional_expense_notes": [
            "Abdominal ultrasound & Liver Function Test (LFT) prior to admission",
            "Anesthesia & OT consumables vary by room category",
            "Post-op antibiotics and 1 follow-up dressing consultation",
        ],
    },
    {
        "name": "Cataract Surgery (Phaco + Foldable IOL)",
        "category": "Procedure",
        "code": "OPHT-66984",
        "description": "Daycare painless cataract lens replacement surgery.",
        "base_consultation_fee": 550.00,
        "base_procedure_cost": 22000.00,
        "base_diagnostics_cost": 1900.00,
        "base_medicines_cost": 1200.00,
        "base_followup_cost": 700.00,
        "typical_stay_days": 0,
        "data_source": "Daycare Ophthalmology Center Tariff Survey (Bhopal)",
        "confidence_level": "High",
        "additional_expense_notes": [
            "Premium multifocal/toric IOL lenses can add ₹12,000–₹30,000 over standard monofocal",
            "Biometry / A-scan pre-op eye measurement",
            "Post-op eye drops for 4 weeks",
        ],
    },
    {
        "name": "3T MRI Knee / Spine Scan",
        "category": "Diagnostic",
        "code": "RAD-73721",
        "description": "High-resolution 3-Tesla diagnostic MRI imaging without admission.",
        "base_consultation_fee": 500.00,
        "base_procedure_cost": 4800.00,
        "base_diagnostics_cost": 0.00,
        "base_medicines_cost": 300.00,
        "base_followup_cost": 500.00,
        "typical_stay_days": 0,
        "data_source": "NABL Standalone Radiology vs. Hospital Price Index (Bhopal)",
        "confidence_level": "High",
        "additional_expense_notes": [
            "IV Contrast dye adds ₹1,400–₹2,200 if ordered by the physician",
            "Film printouts vs. free digital CD/cloud link",
        ],
    },
    {
        "name": "Dengue / Acute Fever Outpatient Stabilization",
        "category": "Treatment",
        "code": "MED-99214",
        "description": "Outpatient consultation, serial CBC platelet monitoring, and hydration therapy.",
        "base_consultation_fee": 500.00,
        "base_procedure_cost": 2200.00,
        "base_diagnostics_cost": 2000.00,
        "base_medicines_cost": 800.00,
        "base_followup_cost": 800.00,
        "typical_stay_days": 0,
        "data_source": "Bhopal Clinic & Pathology Aggregated Tariff",
        "confidence_level": "Medium",
        "additional_expense_notes": [
            "Repeat CBC platelet counts every 24–48 hours until recovery",
            "Inpatient admission only required if warning signs or low platelet counts occur",
        ],
    },
    {
        "name": "Specialist Cardiology Workup (Consult + ECG + 2D Echo + Lipids)",
        "category": "Consultation",
        "code": "CARD-93306",
        "description": "Complete outpatient heart checkup with specialist consultation and imaging.",
        "base_consultation_fee": 850.00,
        "base_procedure_cost": 1900.00,
        "base_diagnostics_cost": 1200.00,
        "base_medicines_cost": 550.00,
        "base_followup_cost": 600.00,
        "typical_stay_days": 0,
        "data_source": "Outpatient Cardiology Center Tariff Index",
        "confidence_level": "High",
        "additional_expense_notes": [
            "Treadmill Stress Test (TMT) if advised adds ₹1,500–₹2,400",
            "Generic statin/BP prescriptions save ~75% vs. branded strips",
        ],
    },
]

SAMPLE_LAB_TESTS = [
    {
        "name": "Complete Blood Count (CBC) + ESR",
        "category": "General Blood Panel",
        "sample_type": "Blood (EDTA)",
        "fasting_required": False,
        "report_turnaround_hours": 8,
        "base_price": 350.00,
        "description": "Checks Hemoglobin, RBC, WBC, Platelets, and inflammation marker ESR.",
        "parameters_included": ["Hemoglobin", "Total WBC Count", "Platelet Count", "RBC Count", "ESR"],
    },
    {
        "name": "Comprehensive Full Body Wellness Package (68 Tests)",
        "category": "Preventive Checkup",
        "sample_type": "Blood + Urine",
        "fasting_required": True,
        "report_turnaround_hours": 16,
        "base_price": 1299.00,
        "description": "Covers CBC, Liver, Kidney, Lipid Profile, HbA1c, Thyroid (TSH), and Urine Routine.",
        "parameters_included": ["Hemoglobin", "Fasting Glucose", "HbA1c", "Total Cholesterol", "TSH", "Serum Creatinine", "SGOT/SGPT"],
    },
    {
        "name": "Diabetes Monitoring (HbA1c + Fasting Blood Sugar)",
        "category": "Diabetes",
        "sample_type": "Blood",
        "fasting_required": True,
        "report_turnaround_hours": 10,
        "base_price": 549.00,
        "description": "3-month average blood glucose control plus fasting blood sugar.",
        "parameters_included": ["HbA1c (%)", "Estimated Avg Glucose", "Fasting Blood Glucose"],
    },
    {
        "name": "Thyroid Profile Total (T3, T4, TSH)",
        "category": "Hormone Panel",
        "sample_type": "Blood (Serum)",
        "fasting_required": False,
        "report_turnaround_hours": 12,
        "base_price": 450.00,
        "description": "Evaluates thyroid gland function for fatigue, weight change, or routine screening.",
        "parameters_included": ["Total T3", "Total T4", "TSH Ultrasensitive"],
    },
    {
        "name": "Lipid Profile (Heart Cholesterol Check)",
        "category": "Cardiac Risk",
        "sample_type": "Blood (Serum)",
        "fasting_required": True,
        "report_turnaround_hours": 10,
        "base_price": 499.00,
        "description": "Measures LDL, HDL, Triglycerides, and VLDL cholesterol ratios.",
        "parameters_included": ["Total Cholesterol", "LDL Cholesterol", "HDL Cholesterol", "Triglycerides"],
    },
    {
        "name": "Fever & Infection Panel (CBC, Malaria, Dengue NS1, Typhoid)",
        "category": "Fever & Infection",
        "sample_type": "Blood",
        "fasting_required": False,
        "report_turnaround_hours": 8,
        "base_price": 1099.00,
        "description": "Rapid home-collected panel for persistent fever evaluation.",
        "parameters_included": ["Platelet Count", "WBC Count", "Dengue NS1 Antigen", "Widal / Typhidot", "Malaria Antigen"],
    },
    {
        "name": "Vitamin D (25-OH) + Vitamin B12 Combo",
        "category": "Vitamins",
        "sample_type": "Blood (Serum)",
        "fasting_required": False,
        "report_turnaround_hours": 18,
        "base_price": 899.00,
        "description": "Screens for common nutritional deficiencies causing fatigue or bone pain.",
        "parameters_included": ["Vitamin D (25-Hydroxy)", "Vitamin B12"],
    },
]


def ensure_healthcare_data_seeded(force: bool = False) -> dict[str, int]:
    """
    Idempotently seed Bhopal facilities, doctors, lab tests, procedures,
    medications, and treatment cost datasets when tables are empty (or force=True).
    """
    with _SEED_LOCK:
        need_procs = force or not MedicalProcedure.objects.exists()
        need_meds = force or not MedicationOption.objects.exists()
        need_facs = force or not Facility.objects.exists()
        need_docs = force or not Doctor.objects.exists()
        need_treatments = force or not TreatmentCostDataset.objects.exists()
        need_labs = force or not LabTestCatalog.objects.exists()

        if not any([need_procs, need_meds, need_facs, need_docs, need_treatments, need_labs]):
            return {
                "facilities": Facility.objects.count(),
                "doctors": Doctor.objects.count(),
                "treatments": TreatmentCostDataset.objects.count(),
                "lab_tests": LabTestCatalog.objects.count(),
            }

        with transaction.atomic():
            if force:
                # Remove old synthetic non-Bhopal records and any stale doctors not in BHOPAL_DOCTORS
                bhopal_doc_names = [d["name"] for d in BHOPAL_DOCTORS]
                Doctor.objects.exclude(city__iexact="Bhopal").delete()
                Doctor.objects.filter(city__iexact="Bhopal").exclude(
                    name__in=bhopal_doc_names
                ).delete()
                Facility.objects.exclude(city__iexact="Bhopal").delete()

            if need_procs:
                for item in SAMPLE_PROCEDURES:
                    MedicalProcedure.objects.update_or_create(
                        name=item["name"], defaults=item
                    )

            if need_meds:
                for item in SAMPLE_MEDICATIONS:
                    MedicationOption.objects.update_or_create(
                        brand_name=item["brand_name"], defaults=item
                    )

            facility_map = {}
            if need_facs or need_docs:
                for item in BHOPAL_FACILITIES:
                    fac, _ = Facility.objects.update_or_create(
                        name=item["name"], defaults=item
                    )
                    facility_map[fac.name] = fac

            if need_docs:
                for item in BHOPAL_DOCTORS:
                    doc_data = dict(item)
                    hospital_name = doc_data.pop("hospital_name")
                    doc_data["hospital"] = facility_map[hospital_name]
                    Doctor.objects.update_or_create(
                        name=doc_data["name"], defaults=doc_data
                    )

            if need_treatments:
                for item in SAMPLE_TREATMENTS:
                    TreatmentCostDataset.objects.update_or_create(
                        name=item["name"], defaults=item
                    )

            if need_labs:
                for item in SAMPLE_LAB_TESTS:
                    LabTestCatalog.objects.update_or_create(
                        name=item["name"], defaults=item
                    )

        return {
            "facilities": Facility.objects.count(),
            "doctors": Doctor.objects.count(),
            "treatments": TreatmentCostDataset.objects.count(),
            "lab_tests": LabTestCatalog.objects.count(),
        }


class Command(BaseCommand):
    help = "Purge non-Bhopal seed data and populate Bhopal healthcare facilities, doctors, and tests."

    def handle(self, *args, **options):
        counts = ensure_healthcare_data_seeded(force=True)
        self.stdout.write(
            self.style.SUCCESS(
                f"Seeded Bhopal healthcare data: {counts['facilities']} Bhopal facilities, "
                f"{counts['doctors']} Bhopal doctors, {counts['treatments']} treatments, "
                f"{counts['lab_tests']} lab tests."
            )
        )
