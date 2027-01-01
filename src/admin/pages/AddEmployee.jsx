// src/admin/pages/AddEmployee.jsx - Full code with dark mode support

import { useState, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { useForm, Controller, useFieldArray } from "react-hook-form";
import "react-datepicker/dist/react-datepicker.css";
import { showToast } from "../../components/common/Toast";
import { addEmployee } from "../store/slices/employeeSlice";
import { fetchOrganizations } from "../store/slices/organizationSlice";
import { fetchCompanies } from "../store/slices/companySlice";
import { fetchDesignations } from "../store/slices/designationSlice";
import { fetchDepartments } from "../store/slices/departmentSlice";
import { fetchRoles } from "../store/slices/roleSlice";
import apiClient from "../../utils/apiClient";
import DateInput from "../components/common/DateInput";
import DocumentModal from "../components/common/DocumentModal";
// ✅ NEW — reusable searchable dropdown
import SearchableSelect from "../../components/common/SearchableSelect";
import {
  getCountryConfig,
  INDIA_EMPLOYEE_TYPES,
  UAE_EMPLOYEE_TYPES,
} from "../utils/countryConfig";
import AddRoleModal from "../components/modals/AddRoleModal";
import AddDesignationModal from "../components/onboarding/AddDesignationModal";
import AddDepartmentModal from "../components/onboarding/AddDepartmentModal";

const AddEmployee = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [, setVisitedSteps] = useState([0]);
  const [stepErrors, setStepErrors] = useState({});
  const [uploadingFiles, setUploadingFiles] = useState({});
  const [deptModalOpen, setDeptModalOpen] = useState(false);
const [desigModalOpen, setDesigModalOpen] = useState(false);
const [roleModalOpen, setRoleModalOpen] = useState(false);

  const [documents, setDocuments] = useState({
    avatar: null,
    avatarFile: null,
    passport_size_photo: null,
    passport_1st_page: null,
    passport_2nd_page: null,
    passport_outer_page: null,
    passport_id_page: null,
    visa_page: null,
    labor_card: null,
    labor_contract: null,
    eid_1st_page: null,
    eid_2nd_page: null,
    educational_1st_page: null,
    educational_2nd_page: null,
    home_country_id_proof: null,
    aadhar_photo: null,
    pan_photo: null,
    voter_id: null,
    driving_license: null,
    passport_india: null,
  });

  const [documentPreviews, setDocumentPreviews] = useState({});
  const [, setUploadedTempFiles] = useState({});

  const [showDocumentModal, setShowDocumentModal] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [additionalDocuments, setAdditionalDocuments] = useState([]);
  const [isSkilled, setIsSkilled] = useState(false);
  const [selectedOrgDetails, setSelectedOrgDetails] = useState(null);
  const [selectedCompanyDetails, setSelectedCompanyDetails] = useState(null);
  const [selectedCountry, setSelectedCountry] = useState("UAE");
  const [countryConfig, setCountryConfig] = useState(getCountryConfig("UAE"));

  const [empIdMode, setEmpIdMode] = useState("auto");
  const [manualEmpId, setManualEmpId] = useState("");

  const { organizations = [] } = useSelector(
    (state) => state.organizations || {},
  );
  const { companies = [] } = useSelector((state) => state.companies || {});
  const { designations = [] } = useSelector(
    (state) => state.designations || {},
  );
  const { departments = [] } = useSelector((state) => state.departments || {});
  const { roles = [] } = useSelector((state) => state.roles || {});

  const sortedDepartments = useMemo(
    () =>
      [...(Array.isArray(departments) ? departments : [])].sort((a, b) =>
        (a.name || "").localeCompare(b.name || "", undefined, {
          sensitivity: "base",
        }),
      ),
    [departments],
  );

  const sortedDesignations = useMemo(
    () =>
      [...(Array.isArray(designations) ? designations : [])].sort((a, b) =>
        (a.name || "").localeCompare(b.name || "", undefined, {
          sensitivity: "base",
        }),
      ),
    [designations],
  );

  const {
    control,
    handleSubmit,
    watch,
    formState: { errors },
    trigger,
    setValue,
    getValues,
  } = useForm({
    defaultValues: {
      first_name: "",
      last_name: "",
      organization_id: "",
      company_id: "",
      designation_id: "",
      department_id: "",
      type: "employee",
      employee_category: "non_doctor",
      default_daily_hours: "9",
      joining_date: "",
      currency: "AED",
      payment_cycle: "Monthly",
      dob: "",
      gender: "male",
      nationality: "",
      marital_status: "",
      special_days: [{ name: "", date: "" }],
      passport_full_name: "",
      passport_number: "",
      passport_issued_date: "",
      passport_expiry_date: "",
      father_name: "",
      mother_name: "",
      address: "",
      passport_issued_from: "",
      place_of_birth: "",
      visa_number: "",
      visa_type: "",
      visa_issued_date: "",
      visa_expiry_date: "",
      labor_number: "",
      labor_issued_date: "",
      labor_expiry_date: "",
      eid_number: "",
      eid_issued_date: "",
      eid_expiry_date: "",
      moh_license_number: "",
      moh_license_expiry_date: "",
      trade_license_name: "",
      dependents: 0,
      company_email: "",
      company_mobile_number: "",
      personal_number: "",
      personal_email: "",
      other_number: "",
      home_country_number: "",
      role: "",
      aadhar_number: "",
      pan_number: "",
      voter_id_number: "",
      driving_license_number: "",
      passport_india_number: "",
      probation_start_date: "",
      probation_end_date: "",
      confirmation_date: "",
      contract_start_date: "",
      contract_end_date: "",
      notice_period_start_date: "",
      last_working_day: "",
      resignation_date: "",
      relieving_date: "",
    },
    shouldUnregister: false,
    mode: "onChange",
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "special_days",
  });

  const watchOrganizationId = watch("organization_id");
  const watchCompanyId = watch("company_id");
  const watchDob = watch("dob");
  const watchJoiningDate = watch("joining_date");
  const passportIssued = watch("passport_issued_date");
  const passportExpiry = watch("passport_expiry_date");
  const visaIssued = watch("visa_issued_date");
  const visaExpiry = watch("visa_expiry_date");
  const laborIssued = watch("labor_issued_date");
  const laborExpiry = watch("labor_expiry_date");
  const eidIssued = watch("eid_issued_date");
  const eidExpiry = watch("eid_expiry_date");

  const generateEmployeeId = (dob, joiningDate) => {
    if (!dob || !joiningDate) return "";

    let dobFormatted = dob;
    let joiningFormatted = joiningDate;

    if (dob.match(/^\d{2}\/\d{2}\/\d{4}$/)) {
      const [day, month, year] = dob.split("/");
      dobFormatted = `${year}-${month}-${day}`;
    }

    if (joiningDate.match(/^\d{2}\/\d{2}\/\d{4}$/)) {
      const [day, month, year] = joiningDate.split("/");
      joiningFormatted = `${year}-${month}-${day}`;
    }

    const dobDate = new Date(dobFormatted);
    const joiningDateObj = new Date(joiningFormatted);

    if (isNaN(dobDate.getTime()) || isNaN(joiningDateObj.getTime())) {
      return "";
    }

    const joiningYear = joiningDateObj.getFullYear();
    const dobDay = String(dobDate.getDate()).padStart(2, "0");
    const dobMonth = String(dobDate.getMonth() + 1).padStart(2, "0");
    const dobDayMonth = `${dobDay}${dobMonth}`;
    const timestamp = Date.now().toString().slice(-4);

    return `EMP${joiningYear}${dobDayMonth}${timestamp}`;
  };

  useEffect(() => {
    if (empIdMode === "auto" && watchDob && watchJoiningDate) {
      const generatedId = generateEmployeeId(watchDob, watchJoiningDate);
      if (generatedId) {
        setValue("employee_id", generatedId);
      }
    }
  }, [watchDob, watchJoiningDate, setValue, empIdMode]);

  useEffect(() => {
    dispatch(fetchOrganizations());
    dispatch(fetchDesignations());
    dispatch(fetchDepartments());
    dispatch(fetchRoles());
  }, [dispatch]);

  useEffect(() => {
    if (!Array.isArray(roles) || roles.length === 0) return;
    if (getValues("role")) return;
    const employeeRole = roles.find(
      (r) => r?.name?.trim().toLowerCase() === "employee",
    );
    if (employeeRole?.id) {
      setValue("role", String(employeeRole.id));
    }
  }, [roles, getValues, setValue]);

  useEffect(() => {
    if (!Array.isArray(organizations) || organizations.length === 0) return;
    if (getValues("organization_id")) return;
    const metroOrg =
      organizations.find(
        (o) => o?.name?.trim().toLowerCase() === "metro",
      ) ||
      organizations.find((o) =>
        o?.name?.trim().toLowerCase().includes("metro"),
      );
    if (metroOrg?.id) {
      setValue("organization_id", String(metroOrg.id));
    }
  }, [organizations, getValues, setValue]);

  useEffect(() => {
    if (watchOrganizationId) {
      const org = organizations.find(
        (org) => org.id === parseInt(watchOrganizationId),
      );

      setSelectedOrgDetails(org || null);

      if (org && org.multi_company === "Yes") {
        dispatch(fetchCompanies(watchOrganizationId));
      } else {
        setValue("company_id", "");
        setSelectedCompanyDetails(null);
      }
    } else {
      setSelectedOrgDetails(null);
      setSelectedCompanyDetails(null);
    }
  }, [watchOrganizationId, organizations, dispatch, setValue]);

  useEffect(() => {
    if (watchCompanyId && companies.length > 0) {
      const company = companies.find(
        (comp) => comp.id === parseInt(watchCompanyId),
      );
      setSelectedCompanyDetails(company || null);

      // UAE Hospital HRMS: always use UAE fields & never require India PAN/Aadhaar
      const normalizedCountry = "UAE";

      setSelectedCountry(normalizedCountry);
      setCountryConfig(getCountryConfig(normalizedCountry));

      const currentCurrency = watch("currency");
      if (!currentCurrency || currentCurrency === "") {
        setValue("currency", "AED");
      }

      if (company && company.raw?.trade_license === "freezone") {
        setValue("labor_number", "");
        setValue("labor_issued_date", "");
        setValue("labor_expiry_date", "");
      }
    } else {
      setSelectedCompanyDetails(null);
      setSelectedCountry("UAE");
      setCountryConfig(getCountryConfig("UAE"));
    }
  }, [watchCompanyId, companies, setValue]);

  const currenciesList = [
    { code: "AED", name: "United Arab Emirates Dirham (AED)" },
    { code: "INR", name: "Indian Rupee (INR)" },
    { code: "USD", name: "United States Dollar (USD)" },
    { code: "EUR", name: "Euro (EUR)" },
    { code: "GBP", name: "British Pound (GBP)" },
  ];

  const paymentCycleOptions = [
    { value: "Monthly", label: "Monthly" },
    { value: "Weekly", label: "Weekly" },
    { value: "Bi-Weekly", label: "Bi-Weekly" },
    { value: "Quarterly", label: "Quarterly" },
  ];

  const getNationalityOptions = () => {
    if (selectedCountry === "India") {
      return INDIA_EMPLOYEE_TYPES;
    }
    return UAE_EMPLOYEE_TYPES;
  };

  const nationalityOptions = getNationalityOptions();

  // ✅ Option arrays for SearchableSelect
  const organizationOptions = useMemo(
    () =>
      (Array.isArray(organizations) ? organizations : [])
        .filter((o) => o && o.id)
        .map((o) => ({ value: String(o.id), label: o.name || "Unnamed" }))
        .sort((a, b) =>
          a.label.localeCompare(b.label, undefined, { sensitivity: "base" }),
        ),
    [organizations],
  );

  const companyOptions = useMemo(
    () =>
      (Array.isArray(companies) ? companies : [])
        .filter((c) => c && c.id)
        .map((c) => ({
          value: String(c.id),
          label: c.company_name || c.name || "Unnamed",
        })),
    [companies],
  );

  const departmentOptions = useMemo(
    () =>
      sortedDepartments
        .filter((d) => d && d.id)
        .map((d) => ({ value: String(d.id), label: d.name })),
    [sortedDepartments],
  );

  const designationOptions = useMemo(
    () =>
      sortedDesignations
        .filter((d) => d && d.id)
        .map((d) => ({ value: String(d.id), label: d.name })),
    [sortedDesignations],
  );

  const userTypeOptions = useMemo(
    () =>
      ["admin", "hr", "manager", "team_lead", "employee"].map((t) => ({
        value: t,
        label: t.charAt(0).toUpperCase() + t.slice(1).replace("_", " "),
      })),
    [],
  );

  const currencyOptions = useMemo(
    () => currenciesList.map((c) => ({ value: c.code, label: c.name })),
    [currenciesList],
  );

  const genderOptions = useMemo(
    () => [
      { value: "male", label: "Male" },
      { value: "female", label: "Female" },
      { value: "other", label: "Other" },
    ],
    [],
  );

  const nationalitySearchOptions = useMemo(
    () => nationalityOptions.map((n) => ({ value: n, label: n })),
    [nationalityOptions],
  );

  const maritalStatusOptions = useMemo(
    () =>
      ["Single", "Married", "Divorced", "Widowed"].map((s) => ({
        value: s,
        label: s,
      })),
    [],
  );

  const visaTypeOptions = useMemo(
    () => [
      { value: "visit_visa", label: "Visit Visa" },
      { value: "employment_visa", label: "Employment Visa" },
      { value: "cancelled_visa", label: "Cancelled Visa" },
      { value: "spouse_visa", label: "Spouse Visa" },
      { value: "company_visa", label: "Company Visa" },
      { value: "family_visa", label: "Family Visa" },
      { value: "other_visa", label: "Other Visa" },
    ],
    [],
  );

  const roleOptions = useMemo(
    () =>
      (Array.isArray(roles) ? roles : [])
        .filter((r) => r && r.id)
        .map((r) => ({ value: String(r.id), label: r.name })),
    [roles],
  );

  const steps = [
    { number: 1, title: "Basic Info", icon: "fas fa-user-circle" },
    { number: 2, title: "Identity Documents", icon: "fas fa-id-card" },
    { number: 3, title: "Visa, Labor & EID", icon: "fas fa-file-contract" },
    { number: 4, title: "Contact", icon: "fas fa-address-card" },
  ];

  const getStepFields = (stepIndex) => {
    switch (stepIndex) {
      case 0: {
        const fields = [
          "first_name",
          "organization_id",
          "designation_id",
          "department_id",
          "type",
          "currency",
          "payment_cycle",
          "dob",
          "joining_date",
          "special_days",
          "probation_start_date",
          "probation_end_date",
          "confirmation_date",
          "contract_start_date",
          "contract_end_date",
          "notice_period_start_date",
          "last_working_day",
          "resignation_date",
          "relieving_date",
        ];
        if (selectedOrgDetails?.multi_company === "Yes") {
          fields.push("company_id");
        }
        if (empIdMode === "manual") {
          fields.push("employee_id");
        }
        return fields;
      }
      case 1: {
        if (selectedCountry === "UAE") {
          return ["passport_issued_date", "passport_expiry_date"];
        } else {
          const fields = [];
          countryConfig.identityDocuments.forEach((doc) => {
            if (doc.required) {
              fields.push(doc.key);
            }
          });
          return fields;
        }
      }
      case 2: {
        if (selectedCountry === "UAE") {
          const laborFields = [];
          if (selectedCompanyDetails?.raw?.trade_license === "mainland") {
            laborFields.push(
              "labor_number",
              "labor_issued_date",
              "labor_expiry_date",
            );
          }
          return [
            "visa_type",
            "visa_number",
            "visa_issued_date",
            "visa_expiry_date",
            ...laborFields,
            "eid_number",
            "eid_issued_date",
            "eid_expiry_date",
          ];
        } else {
          return [];
        }
      }
      case 3:
        return ["company_email", "personal_email", "type", "role"];
      default:
        return [];
    }
  };

  const DocumentUpload = ({
    fieldKey,
    label,
    icon,
    accept = "image/*,.pdf",
    required = false,
  }) => {
    const fileInputId = `doc_${fieldKey}`;
    const isUploading = uploadingFiles[fieldKey];

    return (
      <div className="border border-gray-200 dark:border-gray-700 rounded-lg p-4 bg-gray-50/30 dark:bg-gray-700/30">
        <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">
          <i className={`${icon} text-green-500 mr-2`}></i>
          {label}
          {required && <span className="text-red-500 ml-1">*</span>}
          {!required && (
            <span className="text-xs text-gray-400 dark:text-gray-500 ml-2">
              (Optional)
            </span>
          )}
        </label>
        <div className="flex items-center gap-3 flex-wrap">
          <input
            type="file"
            id={fileInputId}
            accept={accept}
            onChange={(e) => {
              e.stopPropagation();
              handleFileChange(fieldKey, e.target.files[0]);
            }}
            className="hidden"
          />
          <button
            type="button"
            disabled={isUploading}
            onClick={() => document.getElementById(fileInputId).click()}
            className="px-4 py-2 bg-blue-500 text-white rounded-lg text-sm font-semibold hover:bg-blue-600 dark:hover:bg-blue-700 transition-colors flex items-center gap-2 disabled:opacity-60"
          >
            {isUploading ? (
              <>
                <i className="fas fa-spinner fa-spin"></i> Uploading...
              </>
            ) : (
              <>
                <i className="fas fa-upload"></i> Choose File
              </>
            )}
          </button>
          <span className="text-sm text-gray-500 dark:text-gray-400 truncate flex-1">
            {isUploading
              ? "Uploading file..."
              : documents[fieldKey]
                ? "File uploaded ✓"
                : "No file chosen"}
          </span>
        </div>
        {documentPreviews[fieldKey] && documentPreviews[fieldKey] !== "pdf" && (
          <div className="mt-3">
            <img
              src={documentPreviews[fieldKey]}
              alt={label}
              className="h-20 w-20 object-cover rounded-lg border border-gray-200 dark:border-gray-600"
            />
            <button
              type="button"
              onClick={() => {
                setDocuments({ ...documents, [fieldKey]: null });
                setDocumentPreviews({ ...documentPreviews, [fieldKey]: null });
              }}
              className="mt-2 text-xs text-red-500 hover:text-red-600 dark:hover:text-red-400 flex items-center gap-1"
            >
              <i className="fas fa-trash"></i> Remove
            </button>
          </div>
        )}
        {documentPreviews[fieldKey] === "pdf" && (
          <div className="mt-3">
            <div className="h-20 w-20 bg-red-100 dark:bg-red-900/30 rounded-lg flex items-center justify-center border border-gray-200 dark:border-gray-600">
              <i className="fas fa-file-pdf text-red-500 dark:text-red-400 text-3xl"></i>
            </div>
            <button
              type="button"
              onClick={() => {
                setDocuments({ ...documents, [fieldKey]: null });
                setDocumentPreviews({ ...documentPreviews, [fieldKey]: null });
              }}
              className="mt-2 text-xs text-red-500 hover:text-red-600 dark:hover:text-red-400 flex items-center gap-1"
            >
              <i className="fas fa-trash"></i> Remove
            </button>
          </div>
        )}
        <p className="text-xs text-gray-400 dark:text-gray-500 mt-2">
          <i className="fas fa-info-circle mr-1"></i> Max size: 5MB. Allowed:
          JPG, PNG, PDF
        </p>
      </div>
    );
  };

  const handleFileChange = async (fieldKey, file) => {
    if (!file) return;

    const fileSize = file.size / 1024 / 1024;
    const maxSize = fieldKey === "avatar" ? 2 : 5;
    if (fileSize > maxSize) {
      showToast(`File must be less than ${maxSize}MB`, "error");
      return;
    }

    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setDocumentPreviews((prev) => ({
          ...prev,
          [fieldKey]: e.target.result,
        }));
      };
      reader.readAsDataURL(file);
    } else {
      setDocumentPreviews((prev) => ({ ...prev, [fieldKey]: "pdf" }));
    }

    setUploadingFiles((prev) => ({ ...prev, [fieldKey]: true }));

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await apiClient.post(
        "/admin/employees/upload-temp",
        formData,
        {
          headers: { "Content-Type": "multipart/form-data" },
        },
      );

      const result = response.data;
      if (result.status && result.path) {
        setDocuments((prev) => ({ ...prev, [fieldKey]: result.path }));
        setUploadedTempFiles((prev) => ({ ...prev, [fieldKey]: true }));
        showToast(`File uploaded successfully`, "success");
      } else {
        showToast(`Failed to upload`, "error");
        setDocumentPreviews((prev) => ({ ...prev, [fieldKey]: null }));
      }
    } catch (error) {
      showToast(`Upload failed: ${error.message}`, "error");
      setDocumentPreviews((prev) => ({ ...prev, [fieldKey]: null }));
    } finally {
      setUploadingFiles((prev) => ({ ...prev, [fieldKey]: false }));
    }
  };

  const handleNext = async () => {
    const fieldsToValidate = getStepFields(currentStep);
    const isValid = await trigger(fieldsToValidate);

    if (isValid) {
      setStepErrors((prev) => ({ ...prev, [currentStep]: false }));
      setVisitedSteps((prev) => [...new Set([...prev, currentStep + 1])]);
      setCurrentStep(currentStep + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      setStepErrors((prev) => ({ ...prev, [currentStep]: true }));
      showToast("Please fill the required fields", "error");
    }
  };

  const handleStepClick = async (targetStep) => {
    if (targetStep <= currentStep) {
      setCurrentStep(targetStep);
      return;
    }

    const fieldsToValidate = getStepFields(currentStep);
    const isValid = await trigger(fieldsToValidate);

    if (!isValid) {
      setStepErrors((prev) => ({ ...prev, [currentStep]: true }));
      showToast("Please fix required fields before changing section", "error");
      return;
    }

    setStepErrors((prev) => ({ ...prev, [currentStep]: false }));
    setCurrentStep(targetStep);
  };

  const handlePrevious = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const onSubmit = async (data) => {
    setLoading(true);

    const convertDateToBackend = (dateString) => {
      if (!dateString) return "";
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
        return dateString;
      }
      if (dateString && dateString.match(/^\d{2}\/\d{2}\/\d{4}$/)) {
        const [day, month, year] = dateString.split("/");
        return `${year}-${month}-${day}`;
      }
      return dateString;
    };

    const formData = new FormData();

    formData.append("first_name", data.first_name);
    formData.append("last_name", data.last_name || "");

    const employeeId = data.employee_id;
    if (!employeeId) {
      showToast("Please wait, Employee ID is being generated", "error");
      setLoading(false);
      return;
    }
    formData.append("employee_id", employeeId);

    formData.append("organization_id", parseInt(data.organization_id));
    if (selectedOrgDetails?.multi_company === "Yes") {
      if (!data.company_id) {
        showToast("Please select a company", "error");
        setLoading(false);
        return;
      }
      formData.append("company_id", parseInt(data.company_id));
    } else {
      formData.append("company_id", "");
    }

    const isSkilledValue = isSkilled !== null ? (isSkilled ? 1 : 0) : 0;
    formData.append("is_skilled", isSkilledValue);

    if (data.designation_id) {
      formData.append("designation_id", parseInt(data.designation_id));
    }
    if (data.department_id) {
      formData.append("department_id", parseInt(data.department_id));
    }

    formData.append("type", data.type);
    formData.append("gender", data.gender || "");
    formData.append("nationality", data.nationality || "");
    formData.append("marital_status", data.marital_status || "");
    formData.append("currency", data.currency || "");
    formData.append("payment_cycle", data.payment_cycle || "");

    const dob = convertDateToBackend(data.dob);
    const joiningDate = convertDateToBackend(data.joining_date);

    if (!dob) {
      showToast("Date of Birth is required", "error");
      setLoading(false);
      return;
    }
    if (!joiningDate) {
      showToast("Joining Date is required", "error");
      setLoading(false);
      return;
    }

    formData.append("dob", dob);
    formData.append("joining_date", joiningDate);

    formData.append(
      "probation_start_date",
      convertDateToBackend(data.probation_start_date) || "",
    );
    formData.append(
      "probation_end_date",
      convertDateToBackend(data.probation_end_date) || "",
    );
    formData.append(
      "confirmation_date",
      convertDateToBackend(data.confirmation_date) || "",
    );
    formData.append(
      "contract_start_date",
      convertDateToBackend(data.contract_start_date) || "",
    );
    formData.append(
      "contract_end_date",
      convertDateToBackend(data.contract_end_date) || "",
    );
    formData.append(
      "notice_period_start_date",
      convertDateToBackend(data.notice_period_start_date) || "",
    );
    formData.append(
      "last_working_day",
      convertDateToBackend(data.last_working_day) || "",
    );
    formData.append(
      "resignation_date",
      convertDateToBackend(data.resignation_date) || "",
    );
    formData.append(
      "relieving_date",
      convertDateToBackend(data.relieving_date) || "",
    );

    if (data.special_days && data.special_days.length > 0) {
      const validSpecialDays = data.special_days.filter(
        (day) => day.name && day.name.trim() !== "" && day.date,
      );

      if (validSpecialDays.length > 0) {
        const specialDaysName = validSpecialDays.map((day) => day.name.trim());
        const specialDaysDate = validSpecialDays.map((day) => {
          let formattedDate = day.date;
          if (day.date && day.date.match(/^\d{2}\/\d{2}\/\d{4}$/)) {
            const [dayVal, month, year] = day.date.split("/");
            formattedDate = `${year}-${month}-${dayVal}`;
          }
          return formattedDate;
        });

        specialDaysName.forEach((name) => {
          formData.append("special_days_name[]", name);
        });

        specialDaysDate.forEach((date) => {
          formData.append("special_days_date[]", date);
        });
      }
    }

    if (selectedCountry === "UAE") {
      formData.append("passport_full_name", data.passport_full_name || "");
      formData.append("passport_number", data.passport_number || "");
      formData.append(
        "passport_issued_date",
        convertDateToBackend(data.passport_issued_date) || "",
      );
      formData.append(
        "passport_expiry_date",
        convertDateToBackend(data.passport_expiry_date) || "",
      );
      formData.append("passport_issued_from", data.passport_issued_from || "");
      formData.append("place_of_birth", data.place_of_birth || "");
      formData.append("father_name", data.father_name || "");
      formData.append("mother_name", data.mother_name || "");
      formData.append("address", data.address || "");

      formData.append("visa_number", data.visa_number || "");
      formData.append("visa_type", data.visa_type || "");
      formData.append(
        "visa_issued_date",
        convertDateToBackend(data.visa_issued_date) || "",
      );
      formData.append(
        "visa_expiry_date",
        convertDateToBackend(data.visa_expiry_date) || "",
      );

      if (selectedCompanyDetails?.raw?.trade_license === "mainland") {
        formData.append("labor_number", data.labor_number || "");
        formData.append(
          "labor_issued_date",
          convertDateToBackend(data.labor_issued_date) || "",
        );
        formData.append(
          "labor_expiry_date",
          convertDateToBackend(data.labor_expiry_date) || "",
        );
      } else {
        formData.append("labor_number", "");
        formData.append("labor_issued_date", "");
        formData.append("labor_expiry_date", "");
      }

      formData.append("eid_number", data.eid_number || "");
      formData.append(
        "eid_issued_date",
        convertDateToBackend(data.eid_issued_date) || "",
      );
      formData.append(
        "eid_expiry_date",
        convertDateToBackend(data.eid_expiry_date) || "",
      );
    } else {
      formData.append("passport_full_name", "");
      formData.append("passport_number", "");
      formData.append("passport_issued_date", "");
      formData.append("passport_expiry_date", "");
      formData.append("passport_issued_from", "");
      formData.append("place_of_birth", "");
      formData.append("father_name", "");
      formData.append("mother_name", "");
      formData.append("address", data.address || "");
      formData.append("visa_number", "");
      formData.append("visa_type", "");
      formData.append("visa_issued_date", "");
      formData.append("visa_expiry_date", "");
      formData.append("labor_number", "");
      formData.append("labor_issued_date", "");
      formData.append("labor_expiry_date", "");
      formData.append("eid_number", "");
      formData.append("eid_issued_date", "");
      formData.append("eid_expiry_date", "");

      if (data.aadhar_number)
        formData.append("aadhar_number", data.aadhar_number);
      if (data.pan_number) formData.append("pan_number", data.pan_number);
      if (data.voter_id_number)
        formData.append("voter_id_number", data.voter_id_number);
      if (data.driving_license_number)
        formData.append("driving_license_number", data.driving_license_number);
      if (data.passport_india_number)
        formData.append("passport_india_number", data.passport_india_number);
    }

    formData.append(
      "employee_category",
      data.employee_category || "non_doctor",
    );
    formData.append(
      "default_daily_hours",
      data.default_daily_hours ||
        (data.employee_category === "doctor" ? "8" : "9"),
    );
    formData.append("moh_license_number", data.moh_license_number || "");
    formData.append(
      "moh_license_expiry_date",
      convertDateToBackend(data.moh_license_expiry_date) || "",
    );
    formData.append("trade_license_name", data.trade_license_name || "");
    formData.append(
      "dependents",
      data.dependents ? String(data.dependents) : "0",
    );
    formData.append("company_email", data.company_email || "");
    formData.append("company_mobile_number", data.company_mobile_number || "");
    formData.append("personal_number", data.personal_number || "");
    formData.append("personal_email", data.personal_email || "");
    formData.append("other_number", data.other_number || "");
    formData.append("home_country_number", data.home_country_number || "");
    formData.append("role_id", data.role || "");

    if (documents.avatar) {
      formData.append("avatar", documents.avatar);
    }

    if (selectedCountry === "UAE") {
      const uaeDocumentFields = [
        "passport_1st_page",
        "passport_2nd_page",
        "passport_outer_page",
        "passport_id_page",
        "visa_page",
        "labor_card",
        "labor_contract",
        "eid_1st_page",
        "eid_2nd_page",
        "educational_1st_page",
        "educational_2nd_page",
        "home_country_id_proof",
      ];

      uaeDocumentFields.forEach((field) => {
        if (documents[field]) {
          formData.append(field, documents[field]);
        }
      });
    } else {
      const indiaDocumentFields = [
        "aadhar_photo",
        "pan_photo",
        "voter_id",
        "driving_license",
        "passport_india",
        "educational_1st_page",
        "educational_2nd_page",
        "home_country_id_proof",
      ];

      indiaDocumentFields.forEach((field) => {
        if (documents[field]) {
          formData.append(field, documents[field]);
        }
      });
    }

    if (additionalDocuments.length > 0) {
      additionalDocuments.forEach((doc, index) => {
        formData.append(
          `additional_documents[${index}][document_name]`,
          doc.name,
        );
        formData.append(
          `additional_documents[${index}][filename]`,
          doc.filename,
        );
        if (doc.file) {
          formData.append(`additional_documents[${index}][file]`, doc.file);
        }
      });
    }

    const result = await dispatch(addEmployee(formData));

    if (addEmployee.fulfilled.match(result)) {
      showToast(`Employee added successfully!`, "success");
      navigate("/admin/employees");
    } else {
      console.error("Failed to add employee:", result.payload);
      const errorPayload = result.payload;
      if (errorPayload && errorPayload.errors) {
        const errorMessages = Object.entries(errorPayload.errors).map(
          ([field, messages]) =>
            `${field}: ${Array.isArray(messages) ? messages[0] : messages}`,
        );
        showToast(errorMessages.join("\n"), "error");
      } else if (typeof errorPayload === "string") {
        showToast(errorPayload, "error");
      } else {
        showToast("Failed to add employee", "error");
      }
    }
    setLoading(false);
  };

  const handleAddDocument = async (docData) => {
    setUploadingDoc(true);

    try {
      const formData = new FormData();
      formData.append("file", docData.file);

      const response = await apiClient.post(
        "/admin/employees/upload-temp",
        formData,
        {
          headers: { "Content-Type": "multipart/form-data" },
        },
      );

      const result = response.data;

      if (result.status && result.path) {
        const extractFilename = (filePath) => {
          const parts = filePath.split("/");
          return parts[parts.length - 1];
        };

        const filename = extractFilename(result.path);

        if (docData.file.type.startsWith("image/")) {
          const reader = new FileReader();
          reader.onload = (e) => {
            setAdditionalDocuments((prev) => [
              ...prev,
              {
                name: docData.name,
                filename: filename,
                file: docData.file,
                preview: e.target.result,
              },
            ]);
          };
          reader.readAsDataURL(docData.file);
        } else {
          setAdditionalDocuments((prev) => [
            ...prev,
            {
              name: docData.name,
              filename: filename,
              file: docData.file,
              preview: "pdf",
            },
          ]);
        }

        showToast(`Document "${docData.name}" added successfully`, "success");
        setShowDocumentModal(false);
      } else {
        showToast("Failed to upload document", "error");
      }
    } catch (error) {
      showToast(`Upload failed: ${error.message}`, "error");
    } finally {
      setUploadingDoc(false);
    }
  };

  const validationRules = {
    first_name: {
      required: "First name is required",
      minLength: {
        value: 2,
        message: "First name must be at least 2 characters",
      },
    },
    employee_id: {
      required: empIdMode === "manual" ? "Employee ID is required" : false,
      minLength:
        empIdMode === "manual"
          ? {
              value: 3,
              message: "Employee ID must be at least 3 characters",
            }
          : undefined,
    },
    dob: {
      required: "Date of Birth is required",
    },
    joining_date: {
      required: "Joining Date is required",
    },
    organization_id: {
      required: "Organization is required",
    },
    designation_id: {
      required: "Designation is required",
    },
    department_id: {
      required: "Department is required",
    },
    type: {
      required: "User type is required",
    },
    currency: {
      required: "Currency is required",
    },
    payment_cycle: {
      required: "Payment cycle is required",
    },
    role: {
      required: "Role is required",
    },
    company_email: {
      pattern: {
        value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
        message: "Invalid email address format",
      },
    },
    personal_email: {
      required: "Personal email is required",
      pattern: {
        value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
        message: "Invalid email address format",
      },
    },
  };

  const validateIssueDate = (issueDate, expiryDate, fieldName) => {
    if (!issueDate) return true;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const issue = new Date(issueDate);

    if (issue > today) {
      return `${fieldName} cannot be in the future`;
    }

    if (expiryDate && issue >= new Date(expiryDate)) {
      return `Issued date must be before expiry date`;
    }

    return true;
  };

  const validateExpiryDate = (expiryDate, issueDate, fieldName) => {
    if (!expiryDate) return true;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const expiry = new Date(expiryDate);

    if (expiry < today) {
      return `${fieldName} cannot be in the past`;
    }

    if (issueDate && expiry <= new Date(issueDate)) {
      return `Expiry date must be after issued date`;
    }

    return true;
  };

  return (
    <div className="w-full overflow-x-hidden px-4 md:px-6">
      {/* Breadcrumbs */}
      <div className="flex items-center gap-2 text-xs md:text-sm mb-4 md:mb-6 flex-wrap">
        <Link
          to="/admin/employees"
          className="text-green-500 hover:text-green-600 dark:hover:text-green-400 font-medium"
        >
          Employees
        </Link>
        <i className="fas fa-chevron-right text-gray-400 dark:text-gray-500 text-[10px] md:text-xs"></i>
        <span className="text-gray-500 dark:text-gray-400">Add Employee</span>
      </div>

      {/* Page Header */}
      <div className="mb-4 md:mb-6">
        <h2 className="text-xl md:text-3xl font-bold bg-gradient-to-r from-gray-800 to-green-600 bg-clip-text text-transparent dark:from-gray-200 dark:to-green-400">
          <i className="fas fa-user-plus mr-2"></i> Add New Employee
        </h2>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          Fill in the employee details below
        </p>
        {selectedCountry && (
          <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">
            <i className="fas fa-info-circle mr-1"></i>
            Country: <span className="font-semibold">{selectedCountry}</span> -
            {selectedCountry === "UAE"
              ? " Showing UAE-specific fields"
              : " Showing India-specific fields"}
          </p>
        )}
      </div>

      {/* Step Indicator */}
      <div className="overflow-x-auto pb-2 mb-4 md:mb-8 -mx-4 px-4">
        <div className="flex gap-2 min-w-max">
          {steps.map((step, index) => (
            <button
              type="button"
              key={step.number}
              onClick={() => handleStepClick(index)}
              className={`px-3 md:px-4 py-1.5 md:py-2 rounded-full text-xs md:text-sm font-semibold transition-all whitespace-nowrap ${
                currentStep === index
                  ? "bg-green-500 text-white shadow-md"
                  : stepErrors[index]
                    ? "bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 border border-red-300 dark:border-red-700"
                    : index < currentStep
                      ? "text-green-500 dark:text-green-400"
                      : "text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-700"
              }`}
            >
              <i className={`${step.icon} mr-1 text-xs md:text-sm`}></i>
              <span className="hidden sm:inline">
                {step.number}. {step.title}
              </span>
              <span className="sm:hidden">{step.number}</span>
              {stepErrors[index] && (
                <i className="fas fa-exclamation-circle ml-1 text-xs"></i>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Form Container */}
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-4 md:p-6 lg:p-8 shadow-soft">
        <form
          onSubmit={(e) => {
            if (currentStep !== steps.length - 1) {
              e.preventDefault();
              return;
            }
            handleSubmit(onSubmit)(e);
          }}
        >
          <div className="space-y-8">
            {stepErrors[currentStep] && (
              <div className="rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 px-3 py-2">
                <p className="text-xs md:text-sm text-red-600 dark:text-red-400">
                  <i className="fas fa-exclamation-circle mr-1"></i>
                  Please complete required fields in this section.
                </p>
              </div>
            )}

            {/* Step 0 - Basic Info */}
            <div className={currentStep === 0 ? "block" : "hidden"}>
              <div>
                <div className="form-section-title mb-4 md:mb-6">
                  <i className="fas fa-user-circle text-green-500 mr-2"></i>
                  <h3 className="text-base md:text-lg font-bold text-gray-800 dark:text-gray-100">
                    Basic Information
                  </h3>
                </div>
                {stepErrors[0] && (
                  <p className="text-xs md:text-sm text-red-500 dark:text-red-400 mb-4">
                    <i className="fas fa-exclamation-triangle mr-1"></i>
                    Please fill all mandatory fields in this section.
                  </p>
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5">
                  {/* First Name */}
                  <div>
                    <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                      <i className="fas fa-user text-green-500 mr-1"></i> First
                      Name <span className="text-red-500">*</span>
                    </label>
                    <Controller
                      name="first_name"
                      control={control}
                      rules={validationRules.first_name}
                      render={({ field }) => (
                        <>
                          <input
                            {...field}
                            type="text"
                            className={`w-full px-3 md:px-4 py-2 md:py-3 bg-gray-50 dark:bg-gray-700/40 border rounded-lg text-sm md:text-base text-gray-800 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 transition-all focus:outline-none focus:ring-2 ${
                              errors.first_name
                                ? "border-red-500 focus:border-red-500"
                                : "border-gray-200 dark:border-gray-600 focus:border-green-500 focus:ring-green-500/20"
                            }`}
                            placeholder="Enter first name"
                          />
                          {errors.first_name && (
                            <p className="mt-1 text-xs text-red-500 dark:text-red-400">
                              {errors.first_name.message}
                            </p>
                          )}
                        </>
                      )}
                    />
                  </div>

                  {/* Last Name */}
                  <div>
                    <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                      <i className="fas fa-user text-green-500 mr-1"></i> Last
                      Name
                    </label>
                    <Controller
                      name="last_name"
                      control={control}
                      render={({ field }) => (
                        <input
                          {...field}
                          type="text"
                          className="w-full px-3 md:px-4 py-2 md:py-3 bg-gray-50 dark:bg-gray-700/40 border border-gray-200 dark:border-gray-600 rounded-lg text-sm md:text-base text-gray-800 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                          placeholder="Enter last name"
                        />
                      )}
                    />
                  </div>

                  {/* ✅ Organization — searchable */}
                  <Controller
                    name="organization_id"
                    control={control}
                    rules={validationRules.organization_id}
                    render={({ field }) => (
                      <SearchableSelect
                        label="Organization"
                        value={field.value}
                        onChange={(val) => field.onChange(val)}
                        options={organizationOptions}
                        error={errors.organization_id?.message}
                        required
                        placeholder="Select Organization"
                        searchPlaceholder="Search organizations..."
                        emptyMessage="No organizations found"
                      />
                    )}
                  />

                  {/* ✅ Company — searchable */}
                  <Controller
                    name="company_id"
                    control={control}
                    rules={{
                      required:
                        selectedOrgDetails?.multi_company === "Yes"
                          ? "Company is required"
                          : false,
                    }}
                    render={({ field }) => (
                      <SearchableSelect
                        label="Company"
                        value={field.value}
                        onChange={(val) => field.onChange(val)}
                        options={companyOptions}
                        disabled={selectedOrgDetails?.multi_company !== "Yes"}
                        error={errors.company_id?.message}
                        required={selectedOrgDetails?.multi_company === "Yes"}
                        placeholder={
                          selectedOrgDetails?.multi_company === "Yes"
                            ? "Select Company"
                            : selectedOrgDetails
                              ? "No multiple companies"
                              : "Select organization first"
                        }
                        searchPlaceholder="Search companies..."
                        emptyMessage="No companies found"
                      />
                    )}
                  />

                  {/* Trade License Info */}
                  {selectedCompanyDetails &&
                    selectedCompanyDetails.raw?.trade_license && (
                      <div className="md:col-span-2">
                        <div
                          className={`p-3 rounded-lg ${
                            selectedCompanyDetails.raw?.trade_license ===
                            "mainland"
                              ? "bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800"
                              : "bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800"
                          }`}
                        >
                          <div className="flex items-center gap-2 flex-wrap">
                            <i
                              className={`fas ${
                                selectedCompanyDetails.raw?.trade_license ===
                                "mainland"
                                  ? "fa-building text-blue-600 dark:text-blue-400"
                                  : "fa-globe text-yellow-600 dark:text-yellow-400"
                              }`}
                            ></i>
                            <span className="text-sm font-semibold text-gray-700 dark:text-gray-200">
                              Company Trade License:{" "}
                              <span
                                className={
                                  selectedCompanyDetails.raw?.trade_license ===
                                  "mainland"
                                    ? "text-blue-600 dark:text-blue-400"
                                    : "text-yellow-600 dark:text-yellow-400"
                                }
                              >
                                {selectedCompanyDetails.raw?.trade_license.toUpperCase()}
                              </span>
                            </span>
                            {selectedCompanyDetails.raw?.trade_license ===
                              "mainland" && (
                              <span className="text-xs text-gray-600 dark:text-gray-400 ml-2">
                                <i className="fas fa-info-circle mr-1"></i>
                                Labor details are required for Mainland
                                companies
                              </span>
                            )}
                            {selectedCompanyDetails.raw?.trade_license ===
                              "freezone" && (
                              <span className="text-xs text-gray-600 dark:text-gray-400 ml-2">
                                <i className="fas fa-info-circle mr-1"></i>
                                Labor details are not required for Freezone
                                companies
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                  {/* ✅ Department — searchable + add new */}
                  <Controller
  name="department_id"
  control={control}
  rules={validationRules.department_id}
  render={({ field }) => (
    <SearchableSelect
      label="Department"
      value={field.value}
      onChange={(val) => field.onChange(val)}
      options={departmentOptions}
      error={errors.department_id?.message}
      required
      placeholder="Select Department"
      searchPlaceholder="Search departments..."
      emptyMessage="No departments found"
      onAddNew={() => setDeptModalOpen(true)}
      addNewLabel="Add new department"
    />
  )}
/>

                  {/* ✅ Designation — searchable + add new */}
                  <Controller
  name="designation_id"
  control={control}
  rules={validationRules.designation_id}
  render={({ field }) => (
    <SearchableSelect
      label="Designation"
      value={field.value}
      onChange={(val) => field.onChange(val)}
      options={designationOptions}
      error={errors.designation_id?.message}
      required
      placeholder="Select Designation"
      searchPlaceholder="Search designations..."
      emptyMessage="No designations found"
      onAddNew={() => setDesigModalOpen(true)}
      addNewLabel="Add new designation"
    />
  )}
/>

                  {/* ✅ User Type — searchable */}
                  <Controller
                    name="type"
                    control={control}
                    rules={validationRules.type}
                    render={({ field }) => (
                      <SearchableSelect
                        label="User Type"
                        value={field.value}
                        onChange={(val) => field.onChange(val)}
                        options={userTypeOptions}
                        error={errors.type?.message}
                        required
                        placeholder="Select User Type"
                        searchPlaceholder="Search user type..."
                        emptyMessage="No user types found"
                      />
                    )}
                  />

                  {/* MOH / Healthcare License Number */}
                  <div>
                    <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                      <i className="fas fa-id-badge text-green-500 mr-1"></i>{" "}
                      MOH / DHA / DOH License Number
                    </label>
                    <Controller
                      name="moh_license_number"
                      control={control}
                      render={({ field }) => (
                        <input
                          {...field}
                          type="text"
                          className="w-full px-3 md:px-4 py-2 md:py-3 bg-gray-50 dark:bg-gray-700/40 border border-gray-200 dark:border-gray-600 rounded-lg text-sm md:text-base text-gray-800 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                          placeholder="e.g., MOH-DR-12345"
                        />
                      )}
                    />
                  </div>

                  {/* License Expiry Date */}
                  <div>
                    <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                      <i className="fas fa-calendar-times text-green-500 mr-1"></i>{" "}
                      License Expiry Date
                    </label>
                    <Controller
                      name="moh_license_expiry_date"
                      control={control}
                      render={({ field }) => (
                        <DateInput
                          {...field}
                          placeholder="dd/mm/yyyy"
                          error={!!errors.moh_license_expiry_date}
                        />
                      )}
                    />
                  </div>

                  {/* Trade License Under */}
                  <div>
                    <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                      <i className="fas fa-file-contract text-green-500 mr-1"></i>{" "}
                      Trade License (Under)
                    </label>
                    <Controller
                      name="trade_license_name"
                      control={control}
                      render={({ field }) => (
                        <input
                          {...field}
                          type="text"
                          className="w-full px-3 md:px-4 py-2 md:py-3 bg-gray-50 dark:bg-gray-700/40 border border-gray-200 dark:border-gray-600 rounded-lg text-sm md:text-base text-gray-800 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                          placeholder="e.g., Metro Star Care / Metro Pharmacy"
                        />
                      )}
                    />
                  </div>

                  {/* ✅ Currency — searchable */}
                  <Controller
                    name="currency"
                    control={control}
                    rules={{ required: "Currency is required" }}
                    render={({ field }) => (
                      <SearchableSelect
                        label="Currency"
                        value={field.value}
                        onChange={(val) => field.onChange(val)}
                        options={currencyOptions}
                        error={errors.currency?.message}
                        required
                        placeholder="Select Currency"
                        searchPlaceholder="Search currency..."
                        emptyMessage="No currencies found"
                      />
                    )}
                  />

                  {/* ✅ Payment Cycle — searchable */}
                  <Controller
                    name="payment_cycle"
                    control={control}
                    rules={{ required: "Payment cycle is required" }}
                    render={({ field }) => (
                      <SearchableSelect
                        label="Payment Cycle"
                        value={field.value}
                        onChange={(val) => field.onChange(val)}
                        options={paymentCycleOptions}
                        error={errors.payment_cycle?.message}
                        required
                        placeholder="Select Payment Cycle"
                        searchPlaceholder="Search payment cycle..."
                        emptyMessage="No options found"
                      />
                    )}
                  />

                  {/* ✅ Gender — searchable */}
                  <Controller
                    name="gender"
                    control={control}
                    render={({ field }) => (
                      <SearchableSelect
                        label="Gender"
                        value={field.value}
                        onChange={(val) => field.onChange(val)}
                        options={genderOptions}
                        placeholder="Select Gender"
                        searchPlaceholder="Search gender..."
                        emptyMessage="No options found"
                      />
                    )}
                  />

                  {/* ✅ Nationality — searchable */}
                  {countryConfig.showNationality && (
                    <Controller
                      name="nationality"
                      control={control}
                      render={({ field }) => (
                        <SearchableSelect
                          label="Nationality"
                          value={field.value}
                          onChange={(val) => field.onChange(val)}
                          options={nationalitySearchOptions}
                          placeholder="Select Nationality"
                          searchPlaceholder="Search nationality..."
                          emptyMessage="No nationality found"
                        />
                      )}
                    />
                  )}

                  {/* ✅ Marital Status — searchable */}
                  <Controller
                    name="marital_status"
                    control={control}
                    render={({ field }) => (
                      <SearchableSelect
                        label="Marital Status"
                        value={field.value}
                        onChange={(val) => field.onChange(val)}
                        options={maritalStatusOptions}
                        placeholder="Select Marital Status"
                        searchPlaceholder="Search marital status..."
                        emptyMessage="No options found"
                      />
                    )}
                  />

                  {/* Special Days */}
                  <div className="md:col-span-2">
                    <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                      <i className="fas fa-gift text-green-500 mr-1"></i>{" "}
                      Special Days
                    </label>
                    <div className="space-y-3">
                      {fields.map((field, index) => (
                        <div key={field.id} className="flex gap-3 items-start">
                          <div className="flex-1">
                            <Controller
                              name={`special_days.${index}.name`}
                              control={control}
                              render={({ field }) => (
                                <div>
                                  <input
                                    {...field}
                                    type="text"
                                    placeholder="e.g., Birthday / Anniversary"
                                    className={`w-full px-3 py-2 bg-gray-50 dark:bg-gray-700/40 border rounded-lg text-sm text-gray-800 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none ${
                                      errors?.special_days?.[index]?.name
                                        ? "border-red-500 focus:border-red-500 focus:ring-red-500/20"
                                        : "border-gray-200 dark:border-gray-600 focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                                    }`}
                                  />
                                  {errors?.special_days?.[index]?.name && (
                                    <p className="mt-1 text-xs text-red-500 dark:text-red-400">
                                      {errors.special_days[index].name.message}
                                    </p>
                                  )}
                                </div>
                              )}
                            />
                          </div>
                          <div className="flex-1">
                            <Controller
                              name={`special_days.${index}.date`}
                              control={control}
                              render={({ field }) => (
                                <div>
                                  <DateInput
                                    type="special_day"
                                    {...field}
                                    placeholder="dd/mm/yyyy"
                                    error={
                                      !!errors?.special_days?.[index]?.date
                                    }
                                  />
                                  {errors?.special_days?.[index]?.date && (
                                    <p className="mt-1 text-xs text-red-500 dark:text-red-400">
                                      {errors.special_days[index].date.message}
                                    </p>
                                  )}
                                </div>
                              )}
                            />
                          </div>
                          {index > 0 && (
                            <button
                              type="button"
                              onClick={() => remove(index)}
                              className="p-2 text-red-500 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                            >
                              <i className="fas fa-trash"></i>
                            </button>
                          )}
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => append({ name: "", date: "" })}
                        className="text-green-500 hover:text-green-600 dark:hover:text-green-400 text-sm font-semibold flex items-center gap-2 mt-2"
                      >
                        <i className="fas fa-plus-circle"></i>
                        Add Special Day
                      </button>
                    </div>
                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-2">
                      <i className="fas fa-info-circle mr-1"></i> Add special
                      occasions like birthday, anniversary, etc.
                    </p>
                  </div>

                  {/* Employee ID Section */}
                  <div className="md:col-span-2">
                    <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                      <i className="fas fa-id-card text-green-500 mr-1"></i>{" "}
                      Employee ID <span className="text-red-500">*</span>
                    </label>

                    <div className="flex gap-6 mb-4">
                      <label className="flex items-center cursor-pointer">
                        <input
                          type="radio"
                          name="empIdMode"
                          value="auto"
                          checked={empIdMode === "auto"}
                          onChange={() => {
                            setEmpIdMode("auto");
                            setManualEmpId("");
                            if (watchDob && watchJoiningDate) {
                              setValue(
                                "employee_id",
                                generateEmployeeId(watchDob, watchJoiningDate),
                              );
                            }
                          }}
                          className="mr-2 text-green-500 focus:ring-green-500"
                        />
                        <span className="text-sm text-gray-700 dark:text-gray-300">
                          Auto Generate
                        </span>
                      </label>
                      <label className="flex items-center cursor-pointer">
                        <input
                          type="radio"
                          name="empIdMode"
                          value="manual"
                          checked={empIdMode === "manual"}
                          onChange={() => {
                            setEmpIdMode("manual");
                            setValue("employee_id", manualEmpId);
                          }}
                          className="mr-2 text-green-500 focus:ring-green-500"
                        />
                        <span className="text-sm text-gray-700 dark:text-gray-300">
                          Manual Entry
                        </span>
                      </label>
                    </div>

                    {empIdMode === "auto" && (
                      <>
                        <Controller
                          name="employee_id"
                          control={control}
                          render={({ field }) => (
                            <input
                              {...field}
                              type="text"
                              readOnly
                              disabled
                              className="w-full px-3 md:px-4 py-2 md:py-3 bg-gray-100 dark:bg-gray-700/60 border border-gray-200 dark:border-gray-600 rounded-lg text-sm md:text-base text-gray-600 dark:text-gray-400 cursor-not-allowed"
                              placeholder="Will be auto-generated after entering DOB & Joining Date"
                            />
                          )}
                        />
                        {watchDob && watchJoiningDate && (
                          <p className="mt-1 text-xs text-green-600 dark:text-green-400">
                            <i className="fas fa-check-circle mr-1"></i>
                            Employee ID generated based on DOB and Joining Date
                          </p>
                        )}
                      </>
                    )}

                    {empIdMode === "manual" && (
                      <>
                        <input
                          type="text"
                          value={manualEmpId}
                          onChange={(e) => {
                            setManualEmpId(e.target.value);
                            setValue("employee_id", e.target.value);
                          }}
                          className="w-full px-3 md:px-4 py-2 md:py-3 bg-gray-50 dark:bg-gray-700/40 border border-gray-200 dark:border-gray-600 rounded-lg text-sm md:text-base text-gray-800 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                          placeholder="Enter custom Employee ID (e.g., EMP001)"
                        />
                        <p className="mt-1 text-xs text-gray-400 dark:text-gray-500">
                          <i className="fas fa-info-circle mr-1"></i>
                          Enter a unique employee ID (min 3 characters)
                        </p>
                      </>
                    )}
                  </div>

                  {/* Date of Birth */}
                  <div>
                    <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                      <i className="fas fa-calendar text-green-500 mr-1"></i>{" "}
                      Date of Birth <span className="text-red-500">*</span>
                    </label>
                    <Controller
                      name="dob"
                      control={control}
                      rules={{ required: "Date of Birth is required" }}
                      render={({ field }) => (
                        <>
                          <DateInput
                            type="dob"
                            {...field}
                            placeholder="dd/mm/yyyy"
                            error={!!errors.dob}
                          />
                          {errors.dob && (
                            <p className="mt-1 text-xs text-red-500 dark:text-red-400">
                              {errors.dob.message}
                            </p>
                          )}
                        </>
                      )}
                    />
                  </div>

                  {/* Joining Date */}
                  <div>
                    <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                      <i className="fas fa-calendar-alt text-green-500 mr-1"></i>{" "}
                      Joining Date <span className="text-red-500">*</span>
                    </label>
                    <Controller
                      name="joining_date"
                      control={control}
                      rules={{ required: "Joining Date is required" }}
                      render={({ field }) => (
                        <>
                          <DateInput
                            {...field}
                            placeholder="dd/mm/yyyy"
                            error={!!errors.joining_date}
                          />
                          {errors.joining_date && (
                            <p className="mt-1 text-xs text-red-500 dark:text-red-400">
                              {errors.joining_date.message}
                            </p>
                          )}
                        </>
                      )}
                    />
                  </div>

                  {/* Employee Category & Daily Working Hours */}
                  <div>
                    <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                      <i className="fas fa-user-md text-green-500 mr-1"></i>{" "}
                      Employee Category <span className="text-red-500">*</span>
                    </label>
                    <Controller
                      name="employee_category"
                      control={control}
                      render={({ field }) => (
                        <select
                          {...field}
                          onChange={(e) => {
                            const val = e.target.value;
                            field.onChange(val);
                            setValue(
                              "default_daily_hours",
                              val === "doctor" ? "8" : "9",
                            );
                          }}
                          className="w-full px-3 md:px-4 py-2 md:py-3 bg-gray-50 dark:bg-gray-700/40 border border-gray-200 dark:border-gray-600 rounded-lg text-sm md:text-base text-gray-800 dark:text-gray-100 focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                        >
                          <option value="non_doctor">
                            Non-Doctor (9 hrs/day default)
                          </option>
                          <option value="doctor">
                            Doctor (8 hrs/day default)
                          </option>
                        </select>
                      )}
                    />
                  </div>

                  <div>
                    <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                      <i className="fas fa-clock text-green-500 mr-1"></i>{" "}
                      Default Daily Working Hours
                    </label>
                    <Controller
                      name="default_daily_hours"
                      control={control}
                      render={({ field }) => (
                        <input
                          {...field}
                          type="number"
                          step="0.5"
                          min="1"
                          max="24"
                          className="w-full px-3 md:px-4 py-2 md:py-3 bg-gray-50 dark:bg-gray-700/40 border border-gray-200 dark:border-gray-600 rounded-lg text-sm md:text-base text-gray-800 dark:text-gray-100 focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                          placeholder="8 for Doctors, 9 for Non-Doctors"
                        />
                      )}
                    />
                    <p className="mt-1 text-xs text-gray-400 dark:text-gray-500">
                      Auto-set based on category (Doctors: 8h, Non-Doctors: 9h)
                    </p>
                  </div>

                  {/* Employment Timeline & Dates Section Header */}
                  <div className="md:col-span-2 border-t border-gray-200 dark:border-gray-700 pt-6 mt-2">
                    <div className="form-section-title mb-4 md:mb-6">
                      <i className="fas fa-calendar-alt text-green-500 mr-2"></i>
                      <h3 className="text-base md:text-lg font-bold text-gray-800 dark:text-gray-100">
                        Employment Timeline & Dates
                      </h3>
                    </div>
                  </div>

                  <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-5">
                    {/* Probation Start Date */}
                    <div>
                      <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                        <i className="fas fa-calendar-day text-green-500 mr-1"></i>{" "}
                        Probation Start Date
                      </label>
                      <Controller
                        name="probation_start_date"
                        control={control}
                        render={({ field }) => (
                          <DateInput
                            {...field}
                            placeholder="dd/mm/yyyy"
                            error={!!errors.probation_start_date}
                          />
                        )}
                      />
                    </div>

                    {/* Probation End Date */}
                    <div>
                      <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                        <i className="fas fa-calendar-check text-green-500 mr-1"></i>{" "}
                        Probation End Date
                      </label>
                      <Controller
                        name="probation_end_date"
                        control={control}
                        render={({ field }) => (
                          <DateInput
                            {...field}
                            placeholder="dd/mm/yyyy"
                            error={!!errors.probation_end_date}
                          />
                        )}
                      />
                    </div>

                    {/* Confirmation Date */}
                    <div>
                      <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                        <i className="fas fa-user-check text-green-500 mr-1"></i>{" "}
                        Confirmation Date
                      </label>
                      <Controller
                        name="confirmation_date"
                        control={control}
                        render={({ field }) => (
                          <DateInput
                            {...field}
                            placeholder="dd/mm/yyyy"
                            error={!!errors.confirmation_date}
                          />
                        )}
                      />
                    </div>

                    {/* Contract Start Date */}
                    <div>
                      <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                        <i className="fas fa-file-signature text-green-500 mr-1"></i>{" "}
                        Contract Start Date
                      </label>
                      <Controller
                        name="contract_start_date"
                        control={control}
                        render={({ field }) => (
                          <DateInput
                            {...field}
                            placeholder="dd/mm/yyyy"
                            error={!!errors.contract_start_date}
                          />
                        )}
                      />
                    </div>

                    {/* Contract End Date */}
                    <div>
                      <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                        <i className="fas fa-file-contract text-green-500 mr-1"></i>{" "}
                        Contract End Date
                      </label>
                      <Controller
                        name="contract_end_date"
                        control={control}
                        render={({ field }) => (
                          <DateInput
                            {...field}
                            placeholder="dd/mm/yyyy"
                            error={!!errors.contract_end_date}
                          />
                        )}
                      />
                    </div>

                    {/* Resignation Date */}
                    <div>
                      <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                        <i className="fas fa-envelope-open text-green-500 mr-1"></i>{" "}
                        Resignation Date
                      </label>
                      <Controller
                        name="resignation_date"
                        control={control}
                        render={({ field }) => (
                          <DateInput
                            {...field}
                            placeholder="dd/mm/yyyy"
                            error={!!errors.resignation_date}
                          />
                        )}
                      />
                    </div>

                    {/* Notice Period Start Date */}
                    <div>
                      <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                        <i className="fas fa-hourglass-start text-green-500 mr-1"></i>{" "}
                        Notice Period Start Date
                      </label>
                      <Controller
                        name="notice_period_start_date"
                        control={control}
                        render={({ field }) => (
                          <DateInput
                            {...field}
                            placeholder="dd/mm/yyyy"
                            error={!!errors.notice_period_start_date}
                          />
                        )}
                      />
                    </div>

                    {/* Last Working Day (LWD) */}
                    <div>
                      <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                        <i className="fas fa-business-time text-green-500 mr-1"></i>{" "}
                        Last Working Day (LWD)
                      </label>
                      <Controller
                        name="last_working_day"
                        control={control}
                        render={({ field }) => (
                          <DateInput
                            {...field}
                            placeholder="dd/mm/yyyy"
                            error={!!errors.last_working_day}
                          />
                        )}
                      />
                    </div>

                    {/* Relieving Date */}
                    <div>
                      <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                        <i className="fas fa-door-open text-green-500 mr-1"></i>{" "}
                        Relieving Date
                      </label>
                      <Controller
                        name="relieving_date"
                        control={control}
                        render={({ field }) => (
                          <DateInput
                            {...field}
                            placeholder="dd/mm/yyyy"
                            error={!!errors.relieving_date}
                          />
                        )}
                      />
                    </div>
                  </div>

                  {/* Passport Size Photo */}
                  <div className="md:col-span-2">
                    <div className="border border-gray-200 dark:border-gray-700 rounded-lg p-4 bg-gray-50/30 dark:bg-gray-700/30 mb-4">
                      <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">
                        <i className="fas fa-camera text-green-500 mr-2"></i>
                        Passport Size Photo
                        <span className="text-xs text-gray-400 dark:text-gray-500 ml-2">
                          (Optional)
                        </span>
                      </label>
                      <div className="flex items-start gap-4 flex-wrap">
                        <input
                          type="file"
                          id="doc_avatar"
                          accept="image/png,image/jpeg,image/jpg,image/gif"
                          onChange={(e) => {
                            e.stopPropagation();
                            const file = e.target.files[0];
                            if (!file) return;
                            const fileSize = file.size / 1024 / 1024;
                            if (fileSize > 2) {
                              showToast(
                                "Passport size photo must be less than 2MB",
                                "error",
                              );
                              return;
                            }
                            handleFileChange("avatar", file);
                          }}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            document.getElementById("doc_avatar").click()
                          }
                          className="h-40 w-32 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-xl bg-gray-50 dark:bg-gray-700/40 hover:border-green-400 dark:hover:border-green-500 transition-colors flex items-center justify-center overflow-hidden"
                          aria-label="Upload passport size photo"
                        >
                          {documentPreviews.avatar ? (
                            <img
                              src={documentPreviews.avatar}
                              alt="Passport size"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="text-center text-gray-400 dark:text-gray-500">
                              <i className="far fa-user text-3xl mb-2"></i>
                              <p className="text-lg leading-none">Photo</p>
                            </div>
                          )}
                        </button>
                        <div className="flex-1 min-w-[220px]">
                          <button
                            type="button"
                            onClick={() =>
                              document.getElementById("doc_avatar").click()
                            }
                            className="px-4 py-2 bg-white dark:bg-gray-700 border border-green-200 dark:border-green-800 text-green-600 dark:text-green-400 rounded-full text-sm font-semibold hover:bg-green-50 dark:hover:bg-green-900/20 transition-colors flex items-center gap-2"
                          >
                            <i className="fas fa-upload"></i> Upload Photo
                          </button>
                          <p className="text-sm text-gray-500 dark:text-gray-400 mt-2 truncate">
                            {documents.avatar
                              ? documents.avatar.name || "Photo selected"
                              : "No photo chosen"}
                          </p>
                          <p className="text-xs text-gray-400 dark:text-gray-500 mt-2">
                            <i className="fas fa-info-circle mr-1"></i>{" "}
                            Accepted: JPG, PNG, GIF. Max 2MB. Recommended size:
                            35mm x 45mm (passport size).
                          </p>
                        </div>
                      </div>
                      {documentPreviews.avatar && (
                        <button
                          type="button"
                          onClick={() => {
                            setDocuments({ ...documents, avatar: null });
                            setDocumentPreviews({
                              ...documentPreviews,
                              avatar: null,
                            });
                          }}
                          className="mt-2 text-xs text-red-500 hover:text-red-600 dark:hover:text-red-400 flex items-center gap-1"
                        >
                          <i className="fas fa-trash"></i> Remove
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Employee Category - Skilled/Unskilled */}
                  {countryConfig.showSkilledUnskilled && (
                    <div className="md:col-span-2">
                      <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                        <i className="fas fa-graduation-cap text-green-500 mr-1"></i>
                        Employee Category{" "}
                        <span className="text-red-500">*</span>
                      </label>
                      <div className="flex gap-4">
                        <label className="flex items-center">
                          <input
                            type="radio"
                            name="skillStatus"
                            value="skilled"
                            checked={isSkilled === true}
                            onChange={() => setIsSkilled(true)}
                            className="mr-2 text-green-500 focus:ring-green-500"
                          />
                          <span className="text-sm text-gray-700 dark:text-gray-300">
                            Skilled
                          </span>
                        </label>
                        <label className="flex items-center">
                          <input
                            type="radio"
                            name="skillStatus"
                            value="unskilled"
                            checked={isSkilled === false}
                            onChange={() => setIsSkilled(false)}
                            className="mr-2 text-green-500 focus:ring-green-500"
                          />
                          <span className="text-sm text-gray-700 dark:text-gray-300">
                            Unskilled
                          </span>
                        </label>
                      </div>
                      <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                        <i className="fas fa-info-circle mr-1"></i>
                        Skilled employees need to provide educational documents
                      </p>
                    </div>
                  )}

                  {/* Educational Documents - Only if Skilled */}
                  {isSkilled === true && (
                    <>
                      <div className="md:col-span-2">
                        <div className="border-t border-gray-200 dark:border-gray-700 pt-4 mt-2">
                          <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3 flex items-center">
                            <i className="fas fa-graduation-cap text-green-500 mr-2"></i>
                            Educational Documents
                          </h4>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <DocumentUpload
                              fieldKey="educational_1st_page"
                              label="Educational Certificate (Front)"
                              icon="fas fa-graduation-cap"
                            />
                            <DocumentUpload
                              fieldKey="educational_2nd_page"
                              label="Educational Certificate (Back)"
                              icon="fas fa-graduation-cap"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="md:col-span-2">
                        <DocumentUpload
                          fieldKey="home_country_id_proof"
                          label="Home Country ID Proof"
                          icon="fas fa-home"
                        />
                      </div>
                    </>
                  )}

                  {/* Additional Documents */}
                  <div className="md:col-span-2">
                    <div className="border-t border-gray-200 dark:border-gray-700 pt-4 mt-4">
                      <div className="flex justify-between items-center mb-3">
                        <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 flex items-center">
                          <i className="fas fa-folder-open text-green-500 mr-2"></i>
                          Additional Documents
                        </h4>
                        <button
                          type="button"
                          onClick={() => setShowDocumentModal(true)}
                          className="px-3 py-1.5 bg-green-500 text-white rounded-lg text-sm font-semibold hover:bg-green-600 dark:hover:bg-green-700 transition-colors flex items-center gap-2"
                        >
                          <i className="fas fa-plus-circle"></i>
                          Add Document
                        </button>
                      </div>

                      {additionalDocuments.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mt-3">
                          {additionalDocuments.map((doc, index) => (
                            <div
                              key={index}
                              className="border border-gray-200 dark:border-gray-700 rounded-lg p-3 bg-gray-50 dark:bg-gray-700/40"
                            >
                              <div className="flex items-start justify-between">
                                <div className="flex-1">
                                  <p className="text-sm font-semibold text-gray-700 dark:text-gray-200 truncate">
                                    {doc.name}
                                  </p>
                                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                    {doc.file?.name || "Document uploaded"}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const updatedDocs =
                                      additionalDocuments.filter(
                                        (_, i) => i !== index,
                                      );
                                    setAdditionalDocuments(updatedDocs);
                                  }}
                                  className="text-red-500 hover:text-red-600 dark:hover:text-red-400 ml-2"
                                >
                                  <i className="fas fa-trash"></i>
                                </button>
                              </div>
                              {doc.preview && doc.preview !== "pdf" && (
                                <img
                                  src={doc.preview}
                                  alt={doc.name}
                                  className="mt-2 h-16 w-16 object-cover rounded-lg"
                                />
                              )}
                              {doc.preview === "pdf" && (
                                <div className="mt-2 h-16 w-16 bg-red-100 dark:bg-red-900/30 rounded-lg flex items-center justify-center">
                                  <i className="fas fa-file-pdf text-red-500 dark:text-red-400 text-2xl"></i>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-center py-8 bg-gray-50 dark:bg-gray-700/30 rounded-lg border-2 border-dashed border-gray-200 dark:border-gray-600">
                          <i className="fas fa-file-upload text-gray-400 dark:text-gray-500 text-4xl mb-2"></i>
                          <p className="text-sm text-gray-500 dark:text-gray-400">
                            No additional documents added
                          </p>
                          <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                            Click the "Add Document" button to upload additional
                            documents
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Step 1 - Identity Documents */}
            <div className={currentStep === 1 ? "block" : "hidden"}>
              {selectedCountry === "UAE" ? (
                <div>
                  <div className="form-section-title mb-4 md:mb-6">
                    <i className="fas fa-passport text-green-500 mr-2"></i>
                    <h3 className="text-base md:text-lg font-bold text-gray-800 dark:text-gray-100">
                      Passport Information
                      {countryConfig.passportRequired && (
                        <span className="text-red-500 ml-2">*</span>
                      )}
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5">
                    <div className="md:col-span-2">
                      <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                        <i className="fas fa-user-tag text-green-500 mr-1"></i>{" "}
                        Passport Full Name
                      </label>
                      <Controller
                        name="passport_full_name"
                        control={control}
                        render={({ field }) => (
                          <input
                            {...field}
                            type="text"
                            className="w-full px-3 md:px-4 py-2 md:py-3 bg-gray-50 dark:bg-gray-700/40 border border-gray-200 dark:border-gray-600 rounded-lg text-sm md:text-base text-gray-800 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                            placeholder="Enter name as per passport"
                          />
                        )}
                      />
                    </div>

                    <div>
                      <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                        <i className="fas fa-hashtag text-green-500 mr-1"></i>{" "}
                        Passport Number
                      </label>
                      <Controller
                        name="passport_number"
                        control={control}
                        render={({ field }) => (
                          <input
                            {...field}
                            type="text"
                            className="w-full px-3 md:px-4 py-2 md:py-3 bg-gray-50 dark:bg-gray-700/40 border border-gray-200 dark:border-gray-600 rounded-lg text-sm md:text-base text-gray-800 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                            placeholder="Enter passport number"
                          />
                        )}
                      />
                    </div>

                    <div>
                      <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                        <i className="fas fa-globe text-green-500 mr-1"></i>{" "}
                        Issued From
                      </label>
                      <Controller
                        name="passport_issued_from"
                        control={control}
                        render={({ field }) => (
                          <input
                            {...field}
                            type="text"
                            className="w-full px-3 md:px-4 py-2 md:py-3 bg-gray-50 dark:bg-gray-700/40 border border-gray-200 dark:border-gray-600 rounded-lg text-sm md:text-base text-gray-800 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                            placeholder="Enter issuing country/city"
                          />
                        )}
                      />
                    </div>

                    <div>
                      <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                        <i className="fas fa-calendar-plus text-green-500 mr-1"></i>{" "}
                        Issued Date
                      </label>
                      <Controller
                        name="passport_issued_date"
                        control={control}
                        rules={{
                          validate: (value) =>
                            validateIssueDate(
                              value,
                              passportExpiry,
                              "Passport issued date",
                            ),
                        }}
                        render={({ field }) => (
                          <>
                            <DateInput
                              {...field}
                              placeholder="dd/mm/yyyy"
                              error={!!errors.passport_issued_date}
                            />
                            {errors.passport_issued_date && (
                              <p className="mt-1 text-xs text-red-500 dark:text-red-400">
                                {errors.passport_issued_date.message}
                              </p>
                            )}
                          </>
                        )}
                      />
                    </div>

                    <div>
                      <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                        <i className="fas fa-calendar-times text-green-500 mr-1"></i>{" "}
                        Expiry Date
                      </label>
                      <Controller
                        name="passport_expiry_date"
                        control={control}
                        rules={{
                          validate: (value) =>
                            validateExpiryDate(
                              value,
                              passportIssued,
                              "Passport expiry date",
                            ),
                        }}
                        render={({ field }) => (
                          <>
                            <DateInput
                              {...field}
                              placeholder="dd/mm/yyyy"
                              error={!!errors.passport_expiry_date}
                            />
                            {errors.passport_expiry_date && (
                              <p className="mt-1 text-xs text-red-500 dark:text-red-400">
                                {errors.passport_expiry_date.message}
                              </p>
                            )}
                          </>
                        )}
                      />
                    </div>

                    <div>
                      <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                        <i className="fas fa-map-pin text-green-500 mr-1"></i>{" "}
                        Place of Birth
                      </label>
                      <Controller
                        name="place_of_birth"
                        control={control}
                        render={({ field }) => (
                          <input
                            {...field}
                            type="text"
                            className="w-full px-3 md:px-4 py-2 md:py-3 bg-gray-50 dark:bg-gray-700/40 border border-gray-200 dark:border-gray-600 rounded-lg text-sm md:text-base text-gray-800 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                            placeholder="Enter place of birth"
                          />
                        )}
                      />
                    </div>

                    <div>
                      <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                        <i className="fas fa-father text-green-500 mr-1"></i>{" "}
                        Father's Name
                      </label>
                      <Controller
                        name="father_name"
                        control={control}
                        render={({ field }) => (
                          <input
                            {...field}
                            type="text"
                            className="w-full px-3 md:px-4 py-2 md:py-3 bg-gray-50 dark:bg-gray-700/40 border border-gray-200 dark:border-gray-600 rounded-lg text-sm md:text-base text-gray-800 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                            placeholder="Enter father's name"
                          />
                        )}
                      />
                    </div>

                    <div>
                      <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                        <i className="fas fa-mother text-green-500 mr-1"></i>{" "}
                        Mother's Name
                      </label>
                      <Controller
                        name="mother_name"
                        control={control}
                        render={({ field }) => (
                          <input
                            {...field}
                            type="text"
                            className="w-full px-3 md:px-4 py-2 md:py-3 bg-gray-50 dark:bg-gray-700/40 border border-gray-200 dark:border-gray-600 rounded-lg text-sm md:text-base text-gray-800 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                            placeholder="Enter mother's name"
                          />
                        )}
                      />
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                        <i className="fas fa-map-marker-alt text-green-500 mr-1"></i>{" "}
                        Address
                      </label>
                      <Controller
                        name="address"
                        control={control}
                        render={({ field }) => (
                          <textarea
                            {...field}
                            rows="2"
                            className="w-full px-3 md:px-4 py-2 md:py-3 bg-gray-50 dark:bg-gray-700/40 border border-gray-200 dark:border-gray-600 rounded-lg text-sm md:text-base text-gray-800 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                            placeholder="Enter full address"
                          ></textarea>
                        )}
                      />
                    </div>

                    <div className="md:col-span-2">
                      <div className="border-t border-gray-200 dark:border-gray-700 pt-4 mt-2">
                        <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3 flex items-center">
                          <i className="fas fa-passport text-green-500 mr-2"></i>
                          Passport Documents
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <DocumentUpload
                            fieldKey="passport_1st_page"
                            label="Passport 1st Page"
                            icon="fas fa-passport"
                          />
                          <DocumentUpload
                            fieldKey="passport_2nd_page"
                            label="Passport 2nd Page"
                            icon="fas fa-passport"
                          />
                          <DocumentUpload
                            fieldKey="passport_outer_page"
                            label="Passport Outer Page"
                            icon="fas fa-passport"
                          />
                          <DocumentUpload
                            fieldKey="passport_id_page"
                            label="Passport ID Page"
                            icon="fas fa-id-card"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="form-section-title mb-4 md:mb-6">
                    <i className="fas fa-id-card text-green-500 mr-2"></i>
                    <h3 className="text-base md:text-lg font-bold text-gray-800 dark:text-gray-100">
                      Identity Documents
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5 mb-6">
                    <div>
                      <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                        <i className="fas fa-id-card text-green-500 mr-1"></i>
                        Aadhaar Number
                      </label>
                      <Controller
                        name="aadhar_number"
                        control={control}
                        render={({ field }) => (
                          <input
                            {...field}
                            type="text"
                            className="w-full px-3 md:px-4 py-2 md:py-3 bg-gray-50 dark:bg-gray-700/40 border border-gray-200 dark:border-gray-600 rounded-lg text-sm md:text-base text-gray-800 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                            placeholder="Enter 12-digit Aadhaar number"
                          />
                        )}
                      />
                      <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                        <i className="fas fa-info-circle mr-1"></i>
                        Enter 12-digit Aadhaar number
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                        <i className="fas fa-id-card text-green-500 mr-1"></i>
                        PAN Number
                        <span className="text-xs text-gray-400 dark:text-gray-500 ml-2">
                          (Optional)
                        </span>
                      </label>
                      <Controller
                        name="pan_number"
                        control={control}
                        render={({ field }) => (
                          <input
                            {...field}
                            type="text"
                            className="w-full px-3 md:px-4 py-2 md:py-3 bg-gray-50 dark:bg-gray-700/40 border border-gray-200 dark:border-gray-600 rounded-lg text-sm md:text-base text-gray-800 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                            placeholder="Enter 10-digit PAN (e.g., ABCDE1234F)"
                          />
                        )}
                      />
                      <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                        <i className="fas fa-info-circle mr-1"></i>
                        10-digit alphanumeric (e.g., ABCDE1234F)
                      </p>
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                        <i className="fas fa-map-marker-alt text-green-500 mr-1"></i>{" "}
                        Address
                      </label>
                      <Controller
                        name="address"
                        control={control}
                        render={({ field }) => (
                          <textarea
                            {...field}
                            rows="2"
                            className="w-full px-3 md:px-4 py-2 md:py-3 bg-gray-50 dark:bg-gray-700/40 border border-gray-200 dark:border-gray-600 rounded-lg text-sm md:text-base text-gray-800 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                            placeholder="Enter full address"
                          ></textarea>
                        )}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <DocumentUpload
                      fieldKey="aadhar_photo"
                      label="Aadhaar Card Photo"
                      icon="fas fa-id-card"
                      required={false}
                    />
                    <DocumentUpload
                      fieldKey="pan_photo"
                      label="PAN Card Photo"
                      icon="fas fa-id-card"
                      required={false}
                    />
                    {countryConfig.identityDocuments.map((doc) => {
                      if (
                        doc.key === "aadhar_photo" ||
                        doc.key === "pan_photo"
                      ) {
                        return null;
                      }
                      return (
                        <DocumentUpload
                          key={doc.key}
                          fieldKey={doc.key}
                          label={`${doc.label}${doc.required ? " *" : ""}`}
                          icon={doc.icon}
                          required={doc.required}
                        />
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Step 2 - Visa, Labor & EID */}
            <div className={currentStep === 2 ? "block" : "hidden"}>
              {selectedCountry === "UAE" ? (
                <div>
                  <div className="form-section-title mb-4 md:mb-6">
                    <i className="fas fa-file-contract text-green-500 mr-2"></i>
                    <h3 className="text-base md:text-lg font-bold text-gray-800 dark:text-gray-100">
                      Visa, Labor & Emirates ID
                    </h3>
                  </div>
                  <div className="space-y-6">
                    {selectedCompanyDetails?.raw?.trade_license ===
                      "mainland" && (
                      <div className="border border-gray-200 dark:border-gray-700 rounded-lg p-4 md:p-5">
                        <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4 flex items-center">
                          <i className="fas fa-briefcase text-green-500 mr-2"></i>
                          Labor Details
                          <span className="text-xs text-red-500 ml-2">
                            * Required for Mainland companies
                          </span>
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5">
                          <div>
                            <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                              <i className="fas fa-briefcase text-green-500 mr-1"></i>{" "}
                              Labor Number{" "}
                              <span className="text-red-500">*</span>
                            </label>
                            <Controller
                              name="labor_number"
                              control={control}
                              rules={{
                                required:
                                  selectedCompanyDetails?.raw?.trade_license ===
                                  "mainland"
                                    ? "Labor number is required for Mainland companies"
                                    : false,
                              }}
                              render={({ field }) => (
                                <>
                                  <input
                                    {...field}
                                    type="text"
                                    className={`w-full px-3 md:px-4 py-2 md:py-3 bg-gray-50 dark:bg-gray-700/40 border rounded-lg text-sm md:text-base text-gray-800 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:ring-2 ${
                                      errors.labor_number
                                        ? "border-red-500"
                                        : "border-gray-200 dark:border-gray-600 focus:border-green-500"
                                    }`}
                                    placeholder="Enter Labor Number"
                                  />
                                  {errors.labor_number && (
                                    <p className="mt-1 text-xs text-red-500 dark:text-red-400">
                                      {errors.labor_number.message}
                                    </p>
                                  )}
                                </>
                              )}
                            />
                          </div>

                          <div>
                            <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                              <i className="fas fa-calendar-plus text-green-500 mr-1"></i>{" "}
                              Labor Issued Date{" "}
                              <span className="text-red-500">*</span>
                            </label>
                            <Controller
                              name="labor_issued_date"
                              control={control}
                              rules={{
                                required:
                                  selectedCompanyDetails?.raw?.trade_license ===
                                  "mainland"
                                    ? "Labor issued date is required for Mainland companies"
                                    : false,
                                validate: (value) =>
                                  validateIssueDate(
                                    value,
                                    laborExpiry,
                                    "Labor issued date",
                                  ),
                              }}
                              render={({ field }) => (
                                <>
                                  <DateInput
                                    {...field}
                                    placeholder="dd/mm/yyyy"
                                    error={!!errors.labor_issued_date}
                                  />
                                  {errors.labor_issued_date && (
                                    <p className="mt-1 text-xs text-red-500 dark:text-red-400">
                                      {errors.labor_issued_date.message}
                                    </p>
                                  )}
                                </>
                              )}
                            />
                          </div>

                          <div>
                            <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                              <i className="fas fa-calendar-times text-green-500 mr-1"></i>{" "}
                              Labor Expiry Date{" "}
                              <span className="text-red-500">*</span>
                            </label>
                            <Controller
                              name="labor_expiry_date"
                              control={control}
                              rules={{
                                required:
                                  selectedCompanyDetails?.raw?.trade_license ===
                                  "mainland"
                                    ? "Labor expiry date is required for Mainland companies"
                                    : false,
                                validate: (value) =>
                                  validateExpiryDate(
                                    value,
                                    laborIssued,
                                    "Labor expiry date",
                                  ),
                              }}
                              render={({ field }) => (
                                <>
                                  <DateInput
                                    {...field}
                                    placeholder="dd/mm/yyyy"
                                    error={!!errors.labor_expiry_date}
                                  />
                                  {errors.labor_expiry_date && (
                                    <p className="mt-1 text-xs text-red-500 dark:text-red-400">
                                      {errors.labor_expiry_date.message}
                                    </p>
                                  )}
                                </>
                              )}
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="border border-gray-200 dark:border-gray-700 rounded-lg p-4 md:p-5">
                      <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4 flex items-center">
                        <i className="fas fa-passport text-green-500 mr-2"></i>
                        Visa Details
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5">
                        <div className="md:col-span-2">
                          {/* ✅ Visa Type — searchable */}
                          <Controller
                            name="visa_type"
                            control={control}
                            render={({ field }) => (
                              <SearchableSelect
                                label="Type of Visa"
                                value={field.value}
                                onChange={(val) => field.onChange(val)}
                                options={visaTypeOptions}
                                placeholder="Select Type of Visa"
                                searchPlaceholder="Search visa type..."
                                emptyMessage="No visa types found"
                              />
                            )}
                          />
                        </div>

                        <div>
                          <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                            <i className="fas fa-id-card text-green-500 mr-1"></i>{" "}
                            Visa Number
                          </label>
                          <Controller
                            name="visa_number"
                            control={control}
                            render={({ field }) => (
                              <input
                                {...field}
                                type="text"
                                className="w-full px-3 md:px-4 py-2 md:py-3 bg-gray-50 dark:bg-gray-700/40 border border-gray-200 dark:border-gray-600 rounded-lg text-sm md:text-base text-gray-800 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                                placeholder="Enter Visa Number"
                              />
                            )}
                          />
                        </div>

                        <div>
                          <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                            <i className="fas fa-calendar-plus text-green-500 mr-1"></i>{" "}
                            Visa Issued Date
                          </label>
                          <Controller
                            name="visa_issued_date"
                            control={control}
                            rules={{
                              validate: (value) =>
                                validateIssueDate(
                                  value,
                                  visaExpiry,
                                  "Visa issued date",
                                ),
                            }}
                            render={({ field }) => (
                              <>
                                <DateInput
                                  {...field}
                                  placeholder="dd/mm/yyyy"
                                  error={!!errors.visa_issued_date}
                                />
                                {errors.visa_issued_date && (
                                  <p className="mt-1 text-xs text-red-500 dark:text-red-400">
                                    {errors.visa_issued_date.message}
                                  </p>
                                )}
                              </>
                            )}
                          />
                        </div>

                        <div>
                          <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                            <i className="fas fa-calendar-times text-green-500 mr-1"></i>{" "}
                            Visa Expiry Date
                          </label>
                          <Controller
                            name="visa_expiry_date"
                            control={control}
                            rules={{
                              validate: (value) =>
                                validateExpiryDate(
                                  value,
                                  visaIssued,
                                  "Visa expiry date",
                                ),
                            }}
                            render={({ field }) => (
                              <>
                                <DateInput
                                  {...field}
                                  placeholder="dd/mm/yyyy"
                                  error={!!errors.visa_expiry_date}
                                />
                                {errors.visa_expiry_date && (
                                  <p className="mt-1 text-xs text-red-500 dark:text-red-400">
                                    {errors.visa_expiry_date.message}
                                  </p>
                                )}
                              </>
                            )}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="border border-gray-200 dark:border-gray-700 rounded-lg p-4 md:p-5">
                      <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4 flex items-center">
                        <i className="fas fa-id-card text-green-500 mr-2"></i>
                        Emirates ID (EID)
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5">
                        <div className="md:col-span-2">
                          <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                            <i className="fas fa-qrcode text-green-500 mr-1"></i>{" "}
                            EID Number
                          </label>
                          <Controller
                            name="eid_number"
                            control={control}
                            render={({ field }) => (
                              <input
                                {...field}
                                type="text"
                                className="w-full px-3 md:px-4 py-2 md:py-3 bg-gray-50 dark:bg-gray-700/40 border border-gray-200 dark:border-gray-600 rounded-lg text-sm md:text-base text-gray-800 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                                placeholder="Enter EID number (e.g., 784-2024-1234567-8)"
                              />
                            )}
                          />
                        </div>

                        <div>
                          <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                            <i className="fas fa-calendar-plus text-green-500 mr-1"></i>{" "}
                            EID Issued Date
                          </label>
                          <Controller
                            name="eid_issued_date"
                            control={control}
                            rules={{
                              validate: (value) =>
                                validateIssueDate(
                                  value,
                                  eidExpiry,
                                  "EID issued date",
                                ),
                            }}
                            render={({ field }) => (
                              <>
                                <DateInput
                                  {...field}
                                  placeholder="dd/mm/yyyy"
                                  error={!!errors.eid_issued_date}
                                />
                                {errors.eid_issued_date && (
                                  <p className="mt-1 text-xs text-red-500 dark:text-red-400">
                                    {errors.eid_issued_date.message}
                                  </p>
                                )}
                              </>
                            )}
                          />
                        </div>

                        <div>
                          <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                            <i className="fas fa-calendar-times text-green-500 mr-1"></i>{" "}
                            EID Expiry Date
                          </label>
                          <Controller
                            name="eid_expiry_date"
                            control={control}
                            rules={{
                              validate: (value) =>
                                validateExpiryDate(
                                  value,
                                  eidIssued,
                                  "EID expiry date",
                                ),
                            }}
                            render={({ field }) => (
                              <>
                                <DateInput
                                  {...field}
                                  placeholder="dd/mm/yyyy"
                                  error={!!errors.eid_expiry_date}
                                />
                                {errors.eid_expiry_date && (
                                  <p className="mt-1 text-xs text-red-500 dark:text-red-400">
                                    {errors.eid_expiry_date.message}
                                  </p>
                                )}
                              </>
                            )}
                          />
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className="border-t border-gray-200 dark:border-gray-700 pt-4 mt-2">
                        <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3 flex items-center">
                          <i className="fas fa-file-contract text-green-500 mr-2"></i>
                          Supporting Documents
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          <DocumentUpload
                            fieldKey="visa_page"
                            label="Visa Page Copy"
                            icon="fas fa-file-contract"
                          />
                          {selectedCompanyDetails?.raw?.trade_license ===
                            "mainland" && (
                            <>
                              <DocumentUpload
                                fieldKey="labor_card"
                                label="Labor Card Copy"
                                icon="fas fa-id-card"
                              />
                              <DocumentUpload
                                fieldKey="labor_contract"
                                label="Attach Labor Contract"
                                icon="fas fa-file-signature"
                              />
                            </>
                          )}
                          <DocumentUpload
                            fieldKey="eid_1st_page"
                            label="EID Front Side"
                            icon="fas fa-id-card"
                          />
                          <DocumentUpload
                            fieldKey="eid_2nd_page"
                            label="EID Back Side"
                            icon="fas fa-id-card"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="form-section-title mb-4 md:mb-6">
                    <i className="fas fa-file-contract text-green-500 mr-2"></i>
                    <h3 className="text-base md:text-lg font-bold text-gray-800 dark:text-gray-100">
                      Visa, Labor & EID
                    </h3>
                  </div>
                  <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-8 text-center">
                    <i className="fas fa-check-circle text-blue-500 dark:text-blue-400 text-4xl mb-3"></i>
                    <h4 className="text-lg font-semibold text-blue-700 dark:text-blue-300 mb-2">
                      No UAE Documents Required
                    </h4>
                    <p className="text-sm text-blue-600 dark:text-blue-400">
                      For Indian employees, Visa, Labor, and Emirates ID
                      documents are not required. These documents are specific
                      to UAE-based employees.
                    </p>
                    <p className="text-xs text-blue-500 dark:text-blue-400 mt-3">
                      <i className="fas fa-info-circle mr-1"></i>
                      You can proceed to the next step.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Step 3 - Contact */}
            <div className={currentStep === 3 ? "block" : "hidden"}>
              <div>
                <div className="form-section-title mb-4 md:mb-6">
                  <i className="fas fa-address-card text-green-500 mr-2"></i>
                  <h3 className="text-base md:text-lg font-bold text-gray-800 dark:text-gray-100">
                    Contact Information & Others
                  </h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5">
                  <div>
                    <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                      <i className="fas fa-users text-green-500 mr-1"></i>{" "}
                      Dependents
                    </label>
                    <Controller
                      name="dependents"
                      control={control}
                      render={({ field }) => (
                        <input
                          {...field}
                          type="number"
                          min="0"
                          className="w-full px-3 md:px-4 py-2 md:py-3 bg-gray-50 dark:bg-gray-700/40 border border-gray-200 dark:border-gray-600 rounded-lg text-sm md:text-base text-gray-800 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                          placeholder="Number of dependents"
                        />
                      )}
                    />
                  </div>

                  <div>
                    <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                      <i className="fas fa-phone text-green-500 mr-1"></i>{" "}
                      Company Mobile Number
                    </label>
                    <Controller
                      name="company_mobile_number"
                      control={control}
                      render={({ field }) => (
                        <input
                          {...field}
                          type="tel"
                          className="w-full px-3 md:px-4 py-2 md:py-3 bg-gray-50 dark:bg-gray-700/40 border border-gray-200 dark:border-gray-600 rounded-lg text-sm md:text-base text-gray-800 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                          placeholder="Enter company mobile number"
                        />
                      )}
                    />
                  </div>

                  <div>
                    <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                      <i className="fas fa-phone text-green-500 mr-1"></i>{" "}
                      Personal Number
                    </label>
                    <Controller
                      name="personal_number"
                      control={control}
                      render={({ field }) => (
                        <input
                          {...field}
                          type="tel"
                          className="w-full px-3 md:px-4 py-2 md:py-3 bg-gray-50 dark:bg-gray-700/40 border border-gray-200 dark:border-gray-600 rounded-lg text-sm md:text-base text-gray-800 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                          placeholder="Enter personal phone number"
                        />
                      )}
                    />
                  </div>

                  <div>
                    <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                      <i className="fas fa-phone-alt text-green-500 mr-1"></i>{" "}
                      Other Number
                    </label>
                    <Controller
                      name="other_number"
                      control={control}
                      render={({ field }) => (
                        <input
                          {...field}
                          type="tel"
                          className="w-full px-3 md:px-4 py-2 md:py-3 bg-gray-50 dark:bg-gray-700/40 border border-gray-200 dark:border-gray-600 rounded-lg text-sm md:text-base text-gray-800 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                          placeholder="Enter alternate number"
                        />
                      )}
                    />
                  </div>

                  <div>
                    <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                      <i className="fas fa-globe text-green-500 mr-1"></i> Home
                      Country Number
                    </label>
                    <Controller
                      name="home_country_number"
                      control={control}
                      render={({ field }) => (
                        <input
                          {...field}
                          type="tel"
                          className="w-full px-3 md:px-4 py-2 md:py-3 bg-gray-50 dark:bg-gray-700/40 border border-gray-200 dark:border-gray-600 rounded-lg text-sm md:text-base text-gray-800 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                          placeholder="Enter home country number"
                        />
                      )}
                    />
                  </div>

                  <div>
                    <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                      <i className="fas fa-envelope text-green-500 mr-1"></i>{" "}
                      Company Email
                    </label>
                    <Controller
                      name="company_email"
                      control={control}
                      rules={validationRules.company_email}
                      render={({ field }) => (
                        <>
                          <input
                            {...field}
                            type="email"
                            className={`w-full px-3 md:px-4 py-2 md:py-3 bg-gray-50 dark:bg-gray-700/40 border rounded-lg text-sm md:text-base text-gray-800 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 transition-all focus:outline-none focus:ring-2 ${
                              errors.company_email
                                ? "border-red-500"
                                : "border-gray-200 dark:border-gray-600 focus:border-green-500"
                            }`}
                            placeholder="name@company.com (Optional)"
                          />
                          {errors.company_email && (
                            <p className="mt-1 text-xs text-red-500 dark:text-red-400">
                              {errors.company_email.message}
                            </p>
                          )}
                        </>
                      )}
                    />
                  </div>

                  <div>
                    <label className="block text-xs md:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                      <i className="fas fa-envelope text-green-500 mr-1"></i>{" "}
                      Personal Email <span className="text-red-500">*</span>
                    </label>
                    <Controller
                      name="personal_email"
                      control={control}
                      rules={validationRules.personal_email}
                      render={({ field }) => (
                        <>
                          <input
                            {...field}
                            type="email"
                            className={`w-full px-3 md:px-4 py-2 md:py-3 bg-gray-50 dark:bg-gray-700/40 border rounded-lg text-sm md:text-base text-gray-800 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 transition-all focus:outline-none focus:ring-2 ${
                              errors.personal_email
                                ? "border-red-500"
                                : "border-gray-200 dark:border-gray-600 focus:border-green-500"
                            }`}
                            placeholder="name@gmail.com"
                          />
                          {errors.personal_email && (
                            <p className="mt-1 text-xs text-red-500 dark:text-red-400">
                              {errors.personal_email.message}
                            </p>
                          )}
                        </>
                      )}
                    />
                  </div>

                  {/* ✅ Role — searchable */}
                  <Controller
  name="role"
  control={control}
  rules={validationRules.role}
  render={({ field }) => (
    <SearchableSelect
      label="Role"
      value={field.value}
      onChange={(val) => field.onChange(val)}
      options={roleOptions}
      error={errors.role?.message}
      required
      placeholder="Select Role"
      searchPlaceholder="Search roles..."
      emptyMessage="No roles found"
      onAddNew={() => setRoleModalOpen(true)}
      addNewLabel="Add new role"
    />
  )}
/>
                </div>
              </div>
            </div>
          </div>

          {/* Navigation Buttons */}
          <div className="flex flex-col-reverse sm:flex-row justify-between gap-3 mt-8 pt-6 border-t border-gray-200 dark:border-gray-700">
            {currentStep > 0 && (
              <button
                type="button"
                onClick={handlePrevious}
                className="px-6 py-2.5 rounded-full font-semibold bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-600 transition-all flex items-center justify-center gap-2"
              >
                <i className="fas fa-arrow-left"></i>
                <span>Previous</span>
              </button>
            )}

            {currentStep < steps.length - 1 ? (
              <button
                type="button"
                onClick={handleNext}
                className="px-6 py-2.5 rounded-full font-semibold bg-green-500 text-white hover:bg-green-600 dark:hover:bg-green-700 transition-all flex items-center justify-center gap-2"
              >
                <span>Next</span>
                <i className="fas fa-arrow-right"></i>
              </button>
            ) : (
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-2.5 rounded-full font-semibold bg-green-500 text-white hover:bg-green-600 dark:hover:bg-green-700 transition-all flex items-center justify-center gap-2 disabled:opacity-70"
              >
                {loading ? (
                  <>
                    <i className="fas fa-spinner fa-spin"></i> Saving...
                  </>
                ) : (
                  <>
                    <i className="fas fa-save"></i> Save Employee
                  </>
                )}
              </button>
            )}
          </div>
        </form>
      </div>
      <DocumentModal
        isOpen={showDocumentModal}
        onClose={() => setShowDocumentModal(false)}
        onSave={handleAddDocument}
        uploading={uploadingDoc}
      />

      <AddDepartmentModal
        isOpen={deptModalOpen}
        onClose={() => setDeptModalOpen(false)}
        onCreated={(dept) => {
          if (dept?.id) {
            setValue("department_id", String(dept.id), {
              shouldValidate: true,
            });
            dispatch(fetchDepartments());
          }
        }}
      />

      {/* ✅ Add Designation Modal */}
      <AddDesignationModal
        isOpen={desigModalOpen}
        onClose={() => setDesigModalOpen(false)}
        onCreated={(des) => {
          if (des?.id) {
            setValue("designation_id", String(des.id), {
              shouldValidate: true,
            });
            dispatch(fetchDesignations());
          }
        }}
      />

      {/* ✅ Add Role Modal */}
      <AddRoleModal
        isOpen={roleModalOpen}
        onClose={() => setRoleModalOpen(false)}
        onCreated={(role) => {
          if (role?.id) {
            setValue("role", String(role.id), { shouldValidate: true });
            dispatch(fetchRoles());
          }
        }}
      />
    </div>
  );
};

export default AddEmployee;