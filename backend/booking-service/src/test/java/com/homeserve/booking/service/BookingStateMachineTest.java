package com.homeserve.booking.service;

import com.homeserve.booking.entity.BookingStatus;
import com.homeserve.booking.exception.ApiException;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class BookingStateMachineTest {

    private final BookingStateMachine stateMachine = new BookingStateMachine();

    @Test
    void allowsExpectedForwardAndCancellationTransitions() {
        assertThat(stateMachine.canTransition(BookingStatus.REQUESTED, BookingStatus.ACCEPTED)).isTrue();
        assertThat(stateMachine.canTransition(BookingStatus.REQUESTED, BookingStatus.CANCELLED)).isTrue();
        assertThat(stateMachine.canTransition(BookingStatus.REQUESTED, BookingStatus.EXPIRED)).isTrue();
        assertThat(stateMachine.canTransition(BookingStatus.ACCEPTED, BookingStatus.PROVIDER_ON_THE_WAY)).isTrue();
        assertThat(stateMachine.canTransition(BookingStatus.ACCEPTED, BookingStatus.CANCELLED)).isTrue();
        assertThat(stateMachine.canTransition(BookingStatus.PROVIDER_ON_THE_WAY, BookingStatus.IN_PROGRESS)).isTrue();
        assertThat(stateMachine.canTransition(BookingStatus.PROVIDER_ON_THE_WAY, BookingStatus.CANCELLED)).isTrue();
        assertThat(stateMachine.canTransition(BookingStatus.IN_PROGRESS, BookingStatus.COMPLETED)).isTrue();

        stateMachine.validateTransition(BookingStatus.REQUESTED, BookingStatus.ACCEPTED);
        stateMachine.validateTransition(BookingStatus.IN_PROGRESS, BookingStatus.COMPLETED);
    }

    @Test
    void rejectsSkippedBackwardAndTerminalTransitions() {
        assertThat(stateMachine.canTransition(BookingStatus.REQUESTED, BookingStatus.IN_PROGRESS)).isFalse();
        assertThat(stateMachine.canTransition(BookingStatus.REQUESTED, BookingStatus.COMPLETED)).isFalse();
        assertThat(stateMachine.canTransition(BookingStatus.ACCEPTED, BookingStatus.COMPLETED)).isFalse();
        assertThat(stateMachine.canTransition(BookingStatus.IN_PROGRESS, BookingStatus.CANCELLED)).isFalse();
        assertThat(stateMachine.canTransition(BookingStatus.COMPLETED, BookingStatus.CANCELLED)).isFalse();
        assertThat(stateMachine.canTransition(BookingStatus.CANCELLED, BookingStatus.ACCEPTED)).isFalse();
        assertThat(stateMachine.canTransition(BookingStatus.EXPIRED, BookingStatus.ACCEPTED)).isFalse();
        assertThat(stateMachine.canTransition(null, BookingStatus.ACCEPTED)).isFalse();
        assertThat(stateMachine.canTransition(BookingStatus.REQUESTED, null)).isFalse();

        assertThatThrownBy(() -> stateMachine.validateTransition(BookingStatus.IN_PROGRESS, BookingStatus.CANCELLED))
                .isInstanceOf(ApiException.class)
                .extracting(ex -> ((ApiException) ex).getStatus())
                .isEqualTo(HttpStatus.CONFLICT);
    }
}
