from datetime import date
from django.core.management.base import BaseCommand
from insurance.models import InsuranceCompany, InsurancePlan


VERIFIED_COMPANIES = [
    {
        "name": "Star Health and Allied Insurance",
        "slug": "star-health",
        "logo_url": "/insurance-logos/star-health.svg",
        "website": "https://www.starhealth.in/",
        "irdai_registration_info": "IRDAI Reg. No. 129 (Health Insurance)",
        "description": "Standalone health insurer offering individual, family floater, and senior citizen health policies.",
    },
    {
        "name": "HDFC ERGO General Insurance",
        "slug": "hdfc-ergo",
        "logo_url": "/insurance-logos/hdfc-ergo.png",
        "website": "https://www.hdfcergo.com/",
        "irdai_registration_info": "IRDAI Reg. No. 146 (General & Health Insurance)",
        "description": "Major Indian general & health insurer offering comprehensive retail health protection.",
    },
    {
        "name": "Niva Bupa Health Insurance",
        "slug": "niva-bupa",
        "logo_url": "/insurance-logos/niva-bupa.png",
        "website": "https://www.nivabupa.com/",
        "irdai_registration_info": "IRDAI Reg. No. 145 (Standalone Health Insurance)",
        "description": "Standalone health insurer known for ReAssure claim restoration and Lock-the-Clock features.",
    },
    {
        "name": "Care Health Insurance",
        "slug": "care-health",
        "logo_url": "/insurance-logos/care-health.png",
        "website": "https://www.careinsurance.com/",
        "irdai_registration_info": "IRDAI Reg. No. 148 (Standalone Health Insurance)",
        "description": "Standalone health insurance provider offering retail, high-cover, and specialized plans.",
    },
]


VERIFIED_PLANS = [
    {
        "company_slug": "star-health",
        "plan_name": "Star Comprehensive Insurance Policy",
        "slug": "star-comprehensive-insurance",
        "short_description": (
            "All-round family & individual policy featuring Any-Room eligibility (depends on tier), "
            "maternity cover after 24 months, and accident coverage from Day 1."
        ),
        "description": (
            "Star Comprehensive Insurance Policy covers adults (18–65 yrs) and dependent children for in-patient "
            "hospitalization, day-care procedures, maternity/newborn cover, and air ambulance benefits. "
            "Pre-existing disease waiting period follows the IRDAI 36-month rule (with an optional PED buy-back rider)."
        ),
        "insurance_type": "Family Floater",
        "coverage_amount_min": 500000,
        "coverage_amount_max": 10000000,
        "coverage_display": "₹5 Lakh – ₹1 Crore",
        "premium_info": "Varies by age, city & sum insured (check exact quote on starhealth.in; indicative family tiers often start ~₹12,000+/yr)",
        "premium_is_indicative": True,
        "indicative_annual_budget_min": 12000,
        "min_entry_age": 18,
        "max_entry_age": 65,
        "supports_self": True,
        "supports_family": True,
        "supports_parents": True,
        "co_payment_info": "0% co-payment for entry ages below 61 (10% co-pay applies for entry ages 61+ per terms)",
        "waiting_period_summary": "Initial: 30 days • Specific ailments & Maternity: 24 months • PED: 36 months",
        "waiting_periods": {
            "initial_days": 30,
            "specific_diseases_months": 24,
            "pre_existing_months": 36,
            "maternity_months": 24,
            "notes": "PED waiting period may optionally be reduced via buy-back rider subject to underwriting.",
        },
        "pre_existing_disease_coverage": "Covered after 36 months of continuous coverage (optional 12-month buy-back rider per wording)",
        "room_rent_limits": "No room rent capping ('Any Room' eligible per sum insured tier & policy terms)",
        "benefits": [
            "No room rent capping on standard single/any-room tiers (subject to policy terms).",
            "Includes maternity & newborn baby coverage after a 24-month waiting period.",
            "In-patient hospitalization, day-care treatments, AYUSH, and annual health check-ups.",
            "Personal accident and automatic restoration of sum insured benefits.",
        ],
        "exclusions": [
            "Claims during initial 30 days (except accidents) or active PED waiting period.",
            "Cosmetic/plastic surgery, unproven treatments, and weight-control unless bariatric criteria met.",
            "Sterility/infertility treatments, hazardous sports, and war/nuclear risks.",
        ],
        "network_hospital_info": (
            "Accepted at Star Health's cashless hospital network across India including major Bhopal "
            "multi-specialty and NABH-accredited hospitals."
        ),
        "supported_hospital_categories": ["Multi-Specialty", "Mid-Tier Private"],
        "claim_procedure": [
            "Visit a Star Health network hospital with your Policy Card and Aadhaar / Photo ID for cashless pre-authorization.",
            "For planned admissions, notify the hospital insurance desk 48 hours before admission; for emergencies, intimate within 24 hours.",
            "For non-network hospitals (reimbursement), pay bills directly and submit original invoices, discharge summary, and reports on the Star Health portal.",
        ],
        "required_documents": [
            "Star Health Policy Copy / Health ID Card",
            "Patient Photo ID & Age Proof (Aadhaar / PAN)",
            "Doctor Consultation Notes, Investigation Reports & Discharge Summary",
            "Original Itemized Hospital Bills and Payment Receipts",
        ],
        "purchase_url": "https://www.starhealth.in/health-insurance/comprehensive-insurance-policy/",
        "source_url": "https://www.starhealth.in/health-insurance/comprehensive-insurance-policy/",
        "last_verified_at": date(2026, 12, 20),
    },
    {
        "company_slug": "star-health",
        "plan_name": "Senior Citizens Red Carpet Health Insurance",
        "slug": "star-senior-citizens-red-carpet",
        "short_description": (
            "Dedicated plan for senior citizens aged 60–75 years featuring a shorter 12-month "
            "pre-existing disease waiting period and lifetime renewal."
        ),
        "description": (
            "Designed specifically for senior citizens between 60 and 75 years at entry, the Senior Citizens Red Carpet "
            "policy covers pre-existing conditions after just 12 months instead of the typical 36 months. It carries "
            "room rent sub-limits and a mandatory 30% co-payment per admissible claim."
        ),
        "insurance_type": "Senior Citizen",
        "coverage_amount_min": 100000,
        "coverage_amount_max": 2500000,
        "coverage_display": "₹1 Lakh – ₹25 Lakh",
        "premium_info": "Age-band based premium on starhealth.in (senior plans vary by sum insured — verify live quote)",
        "premium_is_indicative": True,
        "indicative_annual_budget_min": 15000,
        "min_entry_age": 60,
        "max_entry_age": 75,
        "supports_self": True,
        "supports_family": False,
        "supports_parents": True,
        "co_payment_info": "30% mandatory co-payment on all admissible claims",
        "waiting_period_summary": "Initial: 30 days • Pre-Existing Diseases: 12 months • Specified Ailments: 24 months",
        "waiting_periods": {
            "initial_days": 30,
            "specific_diseases_months": 24,
            "pre_existing_months": 12,
            "notes": "Faster 12-month PED coverage specifically for seniors 60–75.",
        },
        "pre_existing_disease_coverage": "Covered after 12 months (1 year) of continuous policy coverage",
        "room_rent_limits": "Capped by tier: ~1% of Sum Insured/day for ₹1L–₹5L; ₹6,000–₹10,000/day fixed limits on ₹7.5L–₹25L",
        "benefits": [
            "Dedicated entry window for senior citizens aged 60 to 75 years with lifelong renewal.",
            "Shorter 12-month waiting period for declared pre-existing diseases.",
            "Covers outpatient consultation benefits at network hospitals (subject to tier limit).",
        ],
        "exclusions": [
            "Mandatory 30% co-payment borne by the policyholder per claim.",
            "Room rent sub-limits apply; selecting costlier rooms triggers proportionate deductions.",
            "Dental (unless accidental), cosmetic, non-allopathic beyond guidelines, and permanent medical exclusions.",
        ],
        "network_hospital_info": (
            "Empanelled across Star Health cashless network hospitals nationwide and major Bhopal private/multi-specialty hospitals."
        ),
        "supported_hospital_categories": ["Multi-Specialty", "Mid-Tier Private"],
        "claim_procedure": [
            "Present Senior Red Carpet Health Card at the network hospital TPA/insurance desk upon admission.",
            "Pay your applicable 30% co-payment share and any non-medical consumables at discharge.",
        ],
        "required_documents": [
            "Policy Document & Photo ID of Senior Member",
            "Previous Medical History / Discharge Papers",
            "Hospital Bills & Diagnostic Reports",
        ],
        "purchase_url": "https://www.starhealth.in/health-insurance/senior-citizen-red-carpet-policy/",
        "source_url": "https://www.starhealth.in/health-insurance/senior-citizen-red-carpet-policy/",
        "last_verified_at": date(2026, 12, 20),
    },
    {
        "company_slug": "hdfc-ergo",
        "plan_name": "HDFC ERGO Optima Secure",
        "slug": "hdfc-ergo-optima-secure",
        "short_description": (
            "Comprehensive plan doubling base coverage from Day 1 via Secure Benefit, "
            "covering non-medical consumables (Protect Benefit) with zero room rent capping."
        ),
        "description": (
            "HDFC ERGO Optima Secure provides instant 2X coverage effect from Day 1 (100% Secure Benefit) "
            "and adds a Plus Benefit over subsequent renewals regardless of claims, along with built-in "
            "consumables coverage (gloves, masks, kits) and zero room rent restrictions."
        ),
        "insurance_type": "Family Floater",
        "coverage_amount_min": 500000,
        "coverage_amount_max": 20000000,
        "coverage_display": "₹5 Lakh – ₹2 Crore",
        "premium_info": "Depends on age, city zone & cover (check personalized quote directly on hdfcergo.com)",
        "premium_is_indicative": True,
        "indicative_annual_budget_min": 11000,
        "min_entry_age": 18,
        "max_entry_age": None,
        "supports_self": True,
        "supports_family": True,
        "supports_parents": True,
        "co_payment_info": "0% co-payment under standard retail policy terms",
        "waiting_period_summary": "Initial: 30 days • Specific illnesses: 24 months • PED: 36 months",
        "waiting_periods": {
            "initial_days": 30,
            "specific_diseases_months": 24,
            "pre_existing_months": 36,
            "notes": "Accidents covered from Day 1.",
        },
        "pre_existing_disease_coverage": "Covered after 36 months of continuous coverage per IRDAI standards",
        "room_rent_limits": "No room rent capping (covered at actuals up to Sum Insured)",
        "benefits": [
            "Secure Benefit: Doubles your base Sum Insured from Day 1 at no extra cost.",
            "Protect Benefit: Covers non-medical consumables (masks, gloves, surgical kits).",
            "No room rent sub-limits — stay in single private or ICU rooms without proportionate deductions.",
            "Automatic 100% Restore Benefit plus 60 days pre- and 180 days post-hospitalization.",
        ],
        "exclusions": [
            "Standard 30-day initial, 24-month listed ailments, and 36-month PED waiting periods.",
            "Self-injury, substance abuse, cosmetic surgery (non-reconstructive), and experimental treatments.",
            "Maternity and routine dental unless specifically covered via applicable rider/terms.",
        ],
        "network_hospital_info": (
            "Cashless hospitalization across HDFC ERGO empanelled hospitals including major NABH hospitals in Bhopal."
        ),
        "supported_hospital_categories": ["Multi-Specialty", "Mid-Tier Private"],
        "claim_procedure": [
            "Present HDFC ERGO E-Card and KYC ID at any network hospital cashless counter.",
            "Pre-authorization approval is processed directly between hospital desk and HDFC ERGO claims team.",
        ],
        "required_documents": [
            "HDFC ERGO Policy / E-Card & Aadhaar/PAN",
            "Indoor Case Papers, Doctor Prescription & Investigation Reports",
            "Itemized Hospital Invoices & Pharmacy Receipts",
        ],
        "purchase_url": "https://www.hdfcergo.com/health-insurance/optima-secure",
        "source_url": "https://www.hdfcergo.com/health-insurance/optima-secure",
        "last_verified_at": date(2026, 12, 20),
    },
    {
        "company_slug": "niva-bupa",
        "plan_name": "Niva Bupa ReAssure 2.0",
        "slug": "niva-bupa-reassure-2",
        "short_description": (
            "Feature-rich plan with Lock the Clock age-based premium lock, Booster+ carry-forward, "
            "unlimited ReAssure+ sum restoration, and zero room rent capping."
        ),
        "description": (
            "Niva Bupa ReAssure 2.0 locks your entry age until your first paid claim ('Lock the Clock'), "
            "allows unused base cover to carry forward up to 10x ('Booster+'), covers modern treatments lasting "
            "2 hours or more, and places zero sub-limits on room categories."
        ),
        "insurance_type": "Family Floater",
        "coverage_amount_min": 500000,
        "coverage_amount_max": 10000000,
        "coverage_display": "₹5 Lakh – ₹1 Crore",
        "premium_info": "Varies by age lock & variant (Titanium/Bronze/Platinum+ — check quote on nivabupa.com)",
        "premium_is_indicative": True,
        "indicative_annual_budget_min": 10500,
        "min_entry_age": 18,
        "max_entry_age": None,
        "supports_self": True,
        "supports_family": True,
        "supports_parents": True,
        "co_payment_info": "0% co-payment on standard variants (check zone/optional co-pay selection)",
        "waiting_period_summary": "Initial: 30 days • 11 Specific Conditions: 24 months • PED: 36 months",
        "waiting_periods": {
            "initial_days": 30,
            "specific_diseases_months": 24,
            "pre_existing_months": 36,
            "notes": "24-month wait applies to 11 named conditions (cataract, hernia, joint replacement, stones, etc.).",
        },
        "pre_existing_disease_coverage": "Covered after 36 months (PED modification riders available per variant)",
        "room_rent_limits": "No room rent or ICU capping (covered up to Sum Insured)",
        "benefits": [
            "Lock the Clock: Entry age stays locked for premium calculation until your first claim.",
            "Booster+: Carry forward unused base sum insured up to 10x.",
            "ReAssure+: Unlimited reinstatement of Base Sum Insured once triggered after first claim.",
            "Zero room rent capping, 2-hour modern treatments, and Day-1 annual health check-up.",
        ],
        "exclusions": [
            "Claims during initial 30 days (except accidents) or active specific/PED waiting periods.",
            "Cosmetic treatments, outpatient (OPD) unless add-on selected, and substance abuse.",
        ],
        "network_hospital_info": (
            "Extensive cashless network across India and empanelled multi-specialty hospitals in Bhopal."
        ),
        "supported_hospital_categories": ["Multi-Specialty", "Mid-Tier Private"],
        "claim_procedure": [
            "Submit E-Health Card & Photo ID at any Niva Bupa network hospital insurance desk for cashless approval.",
            "Track pre-authorization updates through the Niva Bupa Health App or portal.",
        ],
        "required_documents": [
            "Niva Bupa Health Card & Policy Number",
            "Photo ID Proof (Aadhaar / Voter ID)",
            "Hospitalization Summary, Pathology/Imaging Reports & Final Bill",
        ],
        "purchase_url": "https://www.nivabupa.com/health-insurance-plans/reassure-2.html",
        "source_url": "https://www.nivabupa.com/health-insurance-plans/reassure-2.html",
        "last_verified_at": date(2026, 12, 20),
    },
    {
        "company_slug": "care-health",
        "plan_name": "Care Supreme",
        "slug": "care-supreme",
        "short_description": (
            "Versatile retail health plan with Cumulative Bonus Super, unlimited automatic recharge, "
            "no room rent capping, and optional Care Shield consumables protection."
        ),
        "description": (
            "Care Supreme offers comprehensive retail health insurance with Cumulative Bonus Super that grows "
            "sum insured regardless of claims, unlimited automatic recharge of base sum insured, modern treatments, "
            "and zero room rent capping in its standard layout."
        ),
        "insurance_type": "Family Floater",
        "coverage_amount_min": 500000,
        "coverage_amount_max": 10000000,
        "coverage_display": "₹5 Lakh – ₹1 Crore",
        "premium_info": "Depends on age, members & add-ons (check exact premium on careinsurance.com)",
        "premium_is_indicative": True,
        "indicative_annual_budget_min": 9500,
        "min_entry_age": 18,
        "max_entry_age": None,
        "supports_self": True,
        "supports_family": True,
        "supports_parents": True,
        "co_payment_info": "0% co-payment in standard configuration",
        "waiting_period_summary": "Initial: 30 days • Named ailments: 24 months • PED: 36 months",
        "waiting_periods": {
            "initial_days": 30,
            "specific_diseases_months": 24,
            "pre_existing_months": 36,
            "notes": "Instant cover riders can reduce select waiting periods if purchased.",
        },
        "pre_existing_disease_coverage": "Covered after 36 months of continuous coverage (shortenable via optional riders)",
        "room_rent_limits": "No room rent or ICU capping in standard Care Supreme configuration",
        "benefits": [
            "No room rent or ICU sub-limits in standard configuration.",
            "Cumulative Bonus Super grows sum insured significantly over consecutive years.",
            "Unlimited Automatic Recharge of Base Sum Insured plus AYUSH & Modern treatments.",
        ],
        "exclusions": [
            "Standard 30-day initial, 24-month named ailments, and 36-month PED waiting periods.",
            "Maternity, infertility/IVF, cosmetic/dental (non-accidental), and non-medical consumables unless Care Shield rider chosen.",
        ],
        "network_hospital_info": (
            "Accepted at Care Health's cashless hospital network across Madhya Pradesh and major Bhopal multi-specialty hospitals."
        ),
        "supported_hospital_categories": ["Multi-Specialty", "Mid-Tier Private"],
        "claim_procedure": [
            "Intimate claim at the Care Health desk in a network hospital with E-Card and KYC ID.",
            "For reimbursement outside network, upload bills within policy timelines on careinsurance.com.",
        ],
        "required_documents": [
            "Care Health Policy Copy & Patient KYC ID",
            "Doctor Consultation & Diagnostic Investigation Papers",
            "Original Discharge Summary & Final Hospital Receipts",
        ],
        "purchase_url": "https://www.careinsurance.com/product/care-supreme",
        "source_url": "https://www.careinsurance.com/product/care-supreme",
        "last_verified_at": date(2026, 12, 20),
    },
    {
        "company_slug": "care-health",
        "plan_name": "Care Advantage",
        "slug": "care-advantage",
        "short_description": (
            "High Sum Insured health insurance plan (₹25 Lakh to ₹6 Crore) tailored for families "
            "seeking large protection against major surgeries and medical inflation."
        ),
        "description": (
            "Care Advantage focuses on high-value health protection starting at ₹25 Lakh up to ₹6 Crore, "
            "with unlimited automatic recharge, pre/post hospitalization expenses, modern medical procedures, "
            "and flexible room accommodations (verify optional modifiers on schedule)."
        ),
        "insurance_type": "High Coverage",
        "coverage_amount_min": 2500000,
        "coverage_amount_max": 60000000,
        "coverage_display": "₹25 Lakh – ₹6 Crore",
        "premium_info": "High-cover plan — request personalized age & city quote on careinsurance.com",
        "premium_is_indicative": True,
        "indicative_annual_budget_min": 18000,
        "min_entry_age": 18,
        "max_entry_age": None,
        "supports_self": True,
        "supports_family": True,
        "supports_parents": True,
        "co_payment_info": "0% co-payment in standard high-sum tiers (verify age modifiers)",
        "waiting_period_summary": "Initial: 30 days • Named ailments: 24 months • PED: 36 months",
        "waiting_periods": {
            "initial_days": 30,
            "specific_diseases_months": 24,
            "pre_existing_months": 36,
        },
        "pre_existing_disease_coverage": "Covered after 36 months of continuous coverage",
        "room_rent_limits": "No room rent capping in standard tier (verify room-rent modifier choice on policy schedule)",
        "benefits": [
            "Large base sum insured options from ₹25 Lakh up to ₹6 Crore.",
            "Automatic Recharge of base cover when exhausted in a policy year.",
            "Comprehensive day-care, modern treatments, organ donor & pre/post hospitalization.",
        ],
        "exclusions": [
            "Initial 30 days (except accidents), 24-month named ailments, and 36-month PED period.",
            "Cosmetic, dental (non-accidental), infertility, war, self-injury & unproven treatments.",
        ],
        "network_hospital_info": (
            "Cashless hospitalization across Care Health empanelled multi-specialty and tertiary hospitals nationwide."
        ),
        "supported_hospital_categories": ["Multi-Specialty"],
        "claim_procedure": [
            "Submit Cashless Pre-Authorization request via network hospital TPA desk 48 hrs prior to planned surgery.",
            "Emergency hospitalization claims require intimation within 24 hours of admission.",
        ],
        "required_documents": [
            "Policy E-Card & Identity Proof",
            "Clinical Notes, Diagnostic Reports & Discharge Summary",
            "Final Itemized Bills & Receipts",
        ],
        "purchase_url": "https://www.careinsurance.com/product/care-advantage",
        "source_url": "https://www.careinsurance.com/product/care-advantage",
        "last_verified_at": date(2026, 12, 20),
    },
    {
        "company_slug": "hdfc-ergo",
        "plan_name": "Arogya Sanjeevani Policy (IRDAI Standard)",
        "slug": "arogya-sanjeevani-policy",
        "short_description": (
            "IRDAI-standardized affordable individual & family health cover (₹50,000 to ₹10 Lakh) "
            "designed for basic hospitalization protection with uniform terms across insurers."
        ),
        "description": (
            "Arogya Sanjeevani Policy is a standardized health insurance product mandated by IRDAI, "
            "offering Sum Insured from ₹50,000 to ₹10 Lakhs. Room rent is capped at 2% of Sum Insured "
            "(up to ₹5,000/day), ICU up to 5% (max ₹10,000/day), and claims carry a uniform 5% co-payment."
        ),
        "insurance_type": "Individual",
        "coverage_amount_min": 50000,
        "coverage_amount_max": 1000000,
        "coverage_display": "₹50,000 – ₹10 Lakh",
        "premium_info": "IRDAI standard cover — check insurer portal (hdfcergo.com / irdai.gov.in) for exact age quote",
        "premium_is_indicative": True,
        "indicative_annual_budget_min": 5000,
        "min_entry_age": 18,
        "max_entry_age": 65,
        "supports_self": True,
        "supports_family": True,
        "supports_parents": True,
        "co_payment_info": "5% mandatory co-payment on each eligible claim",
        "waiting_period_summary": "Initial: 30 days • Specific illnesses: 24 months • PED: 36 months",
        "waiting_periods": {
            "initial_days": 30,
            "specific_diseases_months": 24,
            "pre_existing_months": 36,
            "notes": "Standard IRDAI policy wording uniform across Indian general/health insurers.",
        },
        "pre_existing_disease_coverage": "Covered after 36 months of continuous coverage per IRDAI standards",
        "room_rent_limits": "Capped at 2% of Sum Insured per day (max ₹5,000/day); ICU 5% up to ₹10,000/day",
        "benefits": [
            "Entry-friendly sum insured starting from ₹50,000 up to ₹10 Lakh.",
            "Uniform, transparent IRDAI-standard policy wording easy for first-time buyers.",
            "Covers hospitalization, cataract (subject to limits), dental/plastic due to injury, and AYUSH.",
        ],
        "exclusions": [
            "5% mandatory co-payment applies on every eligible claim.",
            "Room rent cap of 2%/day (max ₹5,000); higher room choices trigger proportionate deduction.",
            "Claims during initial 30 days (except accidents), 24m specific ailments, and 36m PED waiting period.",
        ],
        "network_hospital_info": (
            "Accepted at cashless network hospitals of issuing insurers across India including Bhopal hospitals."
        ),
        "supported_hospital_categories": ["Multi-Specialty", "Mid-Tier Private"],
        "claim_procedure": [
            "Present Arogya Sanjeevani E-Card & Photo ID at any network hospital TPA counter.",
            "Pay your 5% co-payment portion and any room-rent difference at hospital billing.",
        ],
        "required_documents": [
            "Policy E-Card & Aadhaar / KYC ID",
            "Doctor Consultation Notes, Diagnostic Reports & Discharge Summary",
            "Hospital Final Invoices & Payment Receipts",
        ],
        "purchase_url": "https://www.hdfcergo.com/health-insurance/arogya-sanjeevani-policy",
        "source_url": "https://irdai.gov.in/",
        "last_verified_at": date(2026, 12, 20),
    },
]


def ensure_verified_insurance_seeded():
    company_map = {}
    for c_data in VERIFIED_COMPANIES:
        comp, _ = InsuranceCompany.objects.update_or_create(
            slug=c_data["slug"], defaults=c_data
        )
        company_map[c_data["slug"]] = comp

    for p_data in VERIFIED_PLANS:
        data = dict(p_data)
        c_slug = data.pop("company_slug")
        data["company"] = company_map[c_slug]
        InsurancePlan.objects.update_or_create(slug=data["slug"], defaults=data)


class Command(BaseCommand):
    help = "Seed verified health insurance companies and plans from official insurer portals."

    def handle(self, *args, **options):
        ensure_verified_insurance_seeded()
        count = InsurancePlan.objects.filter(is_active=True).count()
        self.stdout.write(self.style.SUCCESS(f"Seeded/verified {count} health insurance plans."))
