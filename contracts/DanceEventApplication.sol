//SPDX-License-Identifier: GPL-3.0
pragma solidity ^0.8.4;

/// Digital Dance: placanje kotizacije za audiciju ili radionicu.
/// Novac plesaca ostaje u ugovoru dok se dogadjaj ne odrzi.
contract DanceEventApplication {
    //Stanja

    //organizator dogadjaja
    address payable public organizer;

    //kotizacija u wei
    uint public fee;

    //najveci broj plesaca
    uint public maxDancers;

    //trenutni broj prijava
    uint public applicationsCount;

    //pocetak dogadjaja
    uint public eventStartTime;

    //da li je organizator otkazao dogadjaj
    bool public cancelled;

    //da li je organizator podigao novac
    bool public paidOut;

    //plesaci koji su se prijavili
    mapping(address => bool) public hasApplied;


    //Dogadjaji

    event DancerApplied(address indexed dancer);
    event ApplicationCancelled(address indexed dancer);
    event EventCancelled();
    event RefundSent(address indexed dancer, uint amount);
    event OrganizerPaid(uint amount);

    //Greske

    error OnlyOrganizer();
    error EventFull(uint maxDancers);
    error EventAlreadyStarted();
    error EventNotFinished();
    error EventIsCancelled();
    error EventNotCancelled();
    error WrongFee(uint fee);
    error AlreadyApplied();
    error NotApplied();
    error AlreadyPaidOut();

    //Modifikator: funkciju moze da pozove samo organizator
    modifier onlyOrganizer() {
        if (msg.sender != organizer) {
            revert OnlyOrganizer();
        }
        _;
    }

    //Konstruktor: onaj ko postavlja ugovor je organizator

    constructor(uint eventFee, uint maxNumberOfDancers, uint startsInSeconds) {
        organizer = payable(msg.sender);
        fee = eventFee;
        maxDancers = maxNumberOfDancers;
        eventStartTime = block.timestamp + startsInSeconds;
    }

    //plesac se prijavljuje i uplacuje kotizaciju

    function applyForEvent() external payable {
        if (cancelled) {
            revert EventIsCancelled();
        }
        if (block.timestamp >= eventStartTime) {
            revert EventAlreadyStarted();
        }
        if (msg.value != fee) {
            revert WrongFee(fee);
        }
        if (hasApplied[msg.sender]) {
            revert AlreadyApplied();
        }
        if (applicationsCount >= maxDancers) {
            revert EventFull(maxDancers);
        }

        hasApplied[msg.sender] = true;
        applicationsCount++;

        emit DancerApplied(msg.sender);
    }

    //plesac otkazuje prijavu pre pocetka i odmah dobija novac nazad

    function cancelApplication() external {
        if (block.timestamp >= eventStartTime) {
            revert EventAlreadyStarted();
        }
        if (!hasApplied[msg.sender]) {
            revert NotApplied();
        }

        //stanje menjamo pre slanja novca
        hasApplied[msg.sender] = false;
        applicationsCount--;

        sendRefund(msg.sender);
        emit ApplicationCancelled(msg.sender);
    }

    //organizator otkazuje dogadjaj

    function cancelEvent() external onlyOrganizer {
        if (block.timestamp >= eventStartTime) {
            revert EventAlreadyStarted();
        }
        if (cancelled) {
            revert EventIsCancelled();
        }
        cancelled = true;

        emit EventCancelled();
    }

    //posle otkazanog dogadjaja svaki plesac sam trazi povracaj

    function claimRefund() external {
        if (!cancelled) {
            revert EventNotCancelled();
        }
        if (!hasApplied[msg.sender]) {
            revert NotApplied();
        }

        hasApplied[msg.sender] = false;
        applicationsCount--;

        sendRefund(msg.sender);
    }

    //posle pocetka dogadjaja organizator podize sve kotizacije

    function withdrawFees() external onlyOrganizer {
        if (cancelled) {
            revert EventIsCancelled();
        }
        if (block.timestamp < eventStartTime) {
            revert EventNotFinished();
        }
        if (paidOut) {
            revert AlreadyPaidOut();
        }
        paidOut = true;

        uint amount = address(this).balance;
        (bool success, ) = organizer.call{value: amount}("");
        require(success, "Transfer failed");

        emit OrganizerPaid(amount);
    }

    //pomocna funkcija: vraca kotizaciju plesacu

    function sendRefund(address dancer) private {
        (bool success, ) = payable(dancer).call{value: fee}("");
        require(success, "Refund failed");

        emit RefundSent(dancer, fee);
    }

    //koliko je jos mesta slobodno

    function freeSpots() external view returns (uint) {
        if (cancelled) {
            return 0;
        }
        return maxDancers - applicationsCount;
    }
}
