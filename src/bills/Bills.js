import React, { useState, useEffect } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import FilterComponent from "../filter/FilterComponent";
import Table from "../table/Table";
import ReactPaginate from "react-paginate";

import { hasAdminGroup, MAX_PAGE_SIZE, PAGE_SIZE } from "../utilis/ServiceUtil";
import { format } from "date-fns";
import ConfirmationModal from "../confirmation_modal/ConfirmationModal";

function Bills() {
  const [organisations, setOrganisations] = useState([]);
  const [volunteers, setVolunteers] = useState([]);
  const [bills, setBills] = useState([]);
  const [totalAmount, setTotalAmount] = useState(0.0);

  const [showConfirmationModal, setShowConfirmationModal] = useState(false);
  const [billToDelete, setBillToDelete] = useState(undefined);

  const navigate = useNavigate();

  const userGroups = sessionStorage.getItem("roles");

  // table data
  const theadData = [
    "Mjesto",
    "Datum druženja",
    "Volonter",
    "Organizacija",
    "Iznos (KM)",
  ];

  // pagination
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);

  const handlePaginationChange = (event) => {
    setCurrentPage(event.selected + 1);
  };

  const filters = {
    showOrganisationFilter: true,
    showVolunteerFilter: true,
    showDateFilter: true,
  };
  const [selectedFilters, setSelectedFilters] = useState({});

  const today = new Date();
  const defaultStartDate = format(
    new Date(today.getFullYear(), today.getMonth() - 1, 1), // 01.01.currentYear
    "yyyy-MM-dd",
  );
  const defaultEndDate = format(today, "yyyy-MM-dd");

  useEffect(() => {
    getAccessibleVolunteers(MAX_PAGE_SIZE);
    getAccessibleOrganisations();
    getBills();
  }, []);

  useEffect(() => {
    getBills();
  }, [currentPage, selectedFilters]);

  const getAccessibleOrganisations = async () => {
    await axios
      .get(`${process.env.REACT_APP_API_URL}/organisations/`, {
        headers: {
          Authorization: `Bearer ${sessionStorage.getItem("token")}`,
        },
      })
      .then((response) => setOrganisations(response.data.results))
      .catch((error) => {
        console.log(error);
      });
  };

  const getAccessibleVolunteers = async (pageSize) => {
    await axios
      .get(`${process.env.REACT_APP_API_URL}/volunteers/`, {
        headers: {
          Authorization: `Bearer ${sessionStorage.getItem("token")}`,
        },
        params: {
          page_size: pageSize,
        },
      })
      .then((response) => {
        setVolunteers(response.data.results.map(covertToVolunteerData));
      })
      .catch((error) => {
        console.log(error);
      });
  };

  const covertToVolunteerData = (volunteer) => {
    return {
      id: volunteer.id,
      first_name: volunteer.user.first_name,
      last_name: volunteer.user.last_name,
      name: `${volunteer.user.first_name} ${volunteer.user.last_name}`,
    };
  };

  const searchClicked = async (filters) => {
    setCurrentPage(1);
    setSelectedFilters(filters);
  };

  const getBills = async () => {
    await axios
      .get(`${process.env.REACT_APP_API_URL}/bills/`, {
        headers: {
          Authorization: `Bearer ${sessionStorage.getItem("token")}`,
        },
        params: {
          startDate: selectedFilters?.startDate ?? defaultStartDate,
          endDate: selectedFilters?.endDate ?? defaultEndDate,
          organisationFilter:
            selectedFilters?.organisationFilter === ""
              ? undefined
              : selectedFilters?.organisationFilter,
          volunteerFilter:
            selectedFilters?.volunteerFilter === ""
              ? undefined
              : selectedFilters?.volunteerFilter,
          page: currentPage,
        },
      })
      .then((response) => {
        setTotalElements(response.data.count);
        setTotalPages(Math.ceil(response.data.count / PAGE_SIZE));
        getConvertedBills(response.data);
      })
      .catch((error) => {
        console.log(error);
      });
  };

  const getConvertedBills = (unConvertedBills) => {
    setTotalAmount(unConvertedBills.results.total_amount);
    let newBills = [];
    unConvertedBills.results.results.forEach((bill) => {
      newBills.push(covertToBillData(bill));
    });
    setBills(newBills);
  };

  // formatting table data
  const covertToBillData = (bill) => {
    return {
      id: bill.id,
      place: bill.place,
      date: bill.form_date,
      volunteer: bill.volunteer_name,
      organisation: bill.organisation_name,
      amount: bill.amount,
      form_id: bill.form_id,
    };
  };

  const navigateToFormDetails = (selectedBill) => {
    navigate("/forms/details", {
      state: {
        selectedForm: { id: selectedBill.form_id },
        isViewMode: selectedBill !== undefined,
      },
    });
  };

  const deleteBill = (row) => {
    setShowConfirmationModal(true);
    setBillToDelete(row);
  };

  const onConfirmationModalClose = (isConfirmed) => {
    if (isConfirmed) {
      deleteBillRequest(billToDelete);
    } else {
      setShowConfirmationModal(false);
    }
  };

  // table functions
  const deleteBillRequest = async (row) => {
    await axios
      .delete(`${process.env.REACT_APP_API_URL}/bills/${row.id}/`, {
        headers: {
          Authorization: `Bearer ${sessionStorage.getItem("token")}`,
        },
      })
      .then((response) => {
        setShowConfirmationModal(false);
        setBillToDelete(undefined);
        getBills();
      })
      .catch((error) => {
        console.log(error);
      });
  };

  const downloadExcelFile = async () => {
    await axios
      .get(`${process.env.REACT_APP_API_URL}/bills/download`, {
        params: {
          startDate: selectedFilters?.startDate ?? defaultStartDate,
          endDate: selectedFilters?.endDate ?? defaultEndDate,
          organisationFilter:
            selectedFilters?.organisationFilter === ""
              ? undefined
              : selectedFilters?.organisationFilter,
          volunteerFilter:
            selectedFilters?.volunteerFilter === ""
              ? undefined
              : selectedFilters?.volunteerFilter,
        },
        responseType: "blob", // To handle the file response correctly
        headers: {
          Authorization: `Bearer ${sessionStorage.getItem("token")}`,
        },
      })
      .then((response) => {
        // Get the filename from the response headers
        const contentDisposition = response.headers["content-disposition"];
        const matches =
          contentDisposition && contentDisposition.match(/filename="(.+)"/);
        const filename =
          matches && matches[1] ? matches[1] : "default_filename.xlsx"; // Fallback if no filename

        // Create a link to trigger the download
        const blob = new Blob([response.data], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        }); // Excel MIME type
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = filename; // Use the filename from the server
        link.click();
      })
      .catch((error) => {
        console.error("Error downloading the file:", error);
      });
  };

  const actions = [
    {
      name: "Forma druženja",
      iconClass: "fas fa-file-alt blueIcon",
      onClick: navigateToFormDetails,
      showAction: () => true,
    },
    {
      name: "Obriši",
      iconClass: "fas fa-trash redIcon",
      onClick: deleteBill,
      showAction: () => true,
    },
  ];

  return (
    <div>
      <h1>Pregled računa</h1>
      <div className="filterComponentDiv">
        <FilterComponent
          filters={filters}
          organisationList={organisations}
          volunteerList={volunteers}
          defaultStartDate={defaultStartDate}
          defaultEndDate={defaultEndDate}
          onSearch={searchClicked}
        />
        {hasAdminGroup(userGroups) ? (
          <button
            className="excel-button"
            title="Generiši excel dokument"
            onClick={downloadExcelFile}
          >
            <i className="fas fa-file-excel"></i>
          </button>
        ) : null}
      </div>

      <div className="footerDiv">
        <Table header={theadData} data={bills} actions={actions} />
        <div className="paginationDiv">
          <div> Ukupno: {totalAmount.toFixed(2)} KM</div>
          <ReactPaginate
            className="pagination"
            onPageChange={handlePaginationChange}
            pageCount={totalPages}
            renderOnZeroPageCount={null}
            previousLabel="<"
            nextLabel=">"
            forcePage={currentPage - 1}
          />
        </div>
      </div>
      {showConfirmationModal && (
        <ConfirmationModal
          message="Da li ste sigurni da želite izbrisati ovaj račun?"
          onModalClose={onConfirmationModalClose}
        />
      )}
    </div>
  );
}

export default Bills;
