/** The methods this plugin adds to every Bookshelf model. */
interface CustomQueryMethods {
    /** Override on a model to change its queries. The default does nothing. */
    customQuery(qb: unknown, options?: unknown): void;
    /** Calls `customQuery` with the model's query builder and `options`. */
    applyCustomQuery(options?: unknown): void;
}

/** The part of a Bookshelf model that `applyCustomQuery` uses. */
interface CustomQueryModel extends CustomQueryMethods {
    query(callback: (qb: unknown) => void): unknown;
}

/** The part of `Bookshelf.Model` that the plugin uses to add its methods. */
interface ExtendableModel {
    extend(protoProps: CustomQueryMethods & ThisType<CustomQueryModel>): ExtendableModel;
}

const customQueryPlug = function customQueryPlug(Bookshelf: { Model: ExtendableModel }): void {
    const Model = Bookshelf.Model.extend({
        // override this on the model itself
        customQuery() {},

        applyCustomQuery: function applyCustomQuery(options) {
            this.query((qb) => {
                this.customQuery(qb, options);
            });
        },
    });

    Bookshelf.Model = Model;
};

export = customQueryPlug;
